'use client'

import Image from 'next/image'
import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { dialogLayerClass } from '@/components/ui/dialog-styles'
import type { ProjectImage } from '@/domain/enterprise/entities/project'
import { useRestoreFocus } from '@/libs/useRestoreFocus'
import {
  clampView,
  INITIAL_VIEW,
  MIN_ZOOM,
  swipeStep,
  type ViewerView,
  wrapIndex,
  zoomFromPinch,
  zoomFromWheel,
} from '@/presentation/projects/image-viewer'

const KEYBOARD_ZOOM_DELTA = 400

const controlClass =
  'cursor-pointer flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-white text-primary shadow-md transition hover:bg-primary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent'

type Point = { x: number; y: number }

type Gesture = {
  start: Point
  origin: ViewerView
  distance: number
  pinched: boolean
}

interface ProjectImageViewerProps {
  images: ProjectImage[]
  index: number
  onIndexChange: (index: number) => void
  onClose: () => void
}

function distanceBetween([first, second]: Point[]) {
  return Math.hypot(first.x - second.x, first.y - second.y)
}

export function ProjectImageViewer({
  images,
  index,
  onIndexChange,
  onClose,
}: ProjectImageViewerProps) {
  const [view, setView] = useState<ViewerView>(INITIAL_VIEW)
  const [dragging, setDragging] = useState(false)
  const [direction, setDirection] = useState<'next' | 'previous'>('next')
  const dialogRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)

  const image = images[index]
  const total = images.length
  const zoomed = view.zoom > MIN_ZOOM

  function keepInside(next: ViewerView) {
    const picture = imageRef.current
    const stage = stageRef.current
    if (!picture || !stage) return INITIAL_VIEW
    return clampView(
      next,
      { width: picture.offsetWidth, height: picture.offsetHeight },
      { width: stage.clientWidth, height: stage.clientHeight },
    )
  }

  function show(step: number) {
    if (total < 2) return
    setDirection(step > 0 ? 'next' : 'previous')
    setView(INITIAL_VIEW)
    onIndexChange(wrapIndex(index + step, total))
  }

  function zoomBy(deltaY: number) {
    setView((current) => keepInside({ ...current, zoom: zoomFromWheel(current.zoom, deltaY) }))
  }

  const handlers = useRef({ show, zoomBy, onClose, zoomed })
  useEffect(() => {
    handlers.current = { show, zoomBy, onClose, zoomed }
  })

  useRestoreFocus(true)

  useEffect(() => {
    const root = document.documentElement
    const body = document.body
    const previousBodyOverflow = body.style.overflow
    const previousRootOverflow = root.style.overflow
    const previousGutter = root.style.scrollbarGutter
    const previousRootBackground = root.style.backgroundColor
    root.style.scrollbarGutter = 'stable'
    root.style.overflow = 'hidden'
    root.style.backgroundColor = 'rgb(var(--overlay-rgb))'
    body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKey = (event: KeyboardEvent) => {
      const current = handlers.current
      if (event.key === 'Escape') current.onClose()
      if (event.key === 'ArrowRight' && !current.zoomed) current.show(1)
      if (event.key === 'ArrowLeft' && !current.zoomed) current.show(-1)
      if (event.key === '+' || event.key === '=') current.zoomBy(-KEYBOARD_ZOOM_DELTA)
      if (event.key === '-') current.zoomBy(KEYBOARD_ZOOM_DELTA)
      if (event.key !== 'Tab') return
      const buttons = [
        ...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button') ?? []),
      ].filter((button) => button.offsetParent !== null)
      if (buttons.length === 0) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const inside = buttons.includes(document.activeElement as HTMLButtonElement)
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault()
        first.focus()
      }
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      handlers.current.zoomBy(event.deltaY)
    }

    const dialog = dialogRef.current
    document.addEventListener('keydown', onKey)
    dialog?.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      document.removeEventListener('keydown', onKey)
      dialog?.removeEventListener('wheel', onWheel)
      body.style.overflow = previousBodyOverflow
      root.style.overflow = previousRootOverflow
      root.style.scrollbarGutter = previousGutter
      root.style.backgroundColor = previousRootBackground
    }
  }, [])

  useEffect(() => {
    for (const step of [1, -1]) {
      const neighbour = images[wrapIndex(index + step, images.length)]
      if (neighbour) new window.Image().src = neighbour.url
    }
  }, [images, index])

  function startGesture(pinched: boolean) {
    const points = [...pointers.current.values()]
    gesture.current = {
      start: points[0],
      origin: view,
      distance: points.length > 1 ? distanceBetween(points) : 0,
      pinched,
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    startGesture(pointers.current.size > 1)
    setDragging(true)
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || !pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = [...pointers.current.values()]

    if (points.length > 1) {
      const zoom = zoomFromPinch(active.origin.zoom, active.distance, distanceBetween(points))
      setView(keepInside({ ...active.origin, zoom }))
      return
    }

    if (active.origin.zoom <= MIN_ZOOM) return
    setView(
      keepInside({
        zoom: active.origin.zoom,
        x: active.origin.x + points[0].x - active.start.x,
        y: active.origin.y + points[0].y - active.start.y,
      }),
    )
  }

  function onPointerEnd(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || !pointers.current.delete(event.pointerId)) return

    if (pointers.current.size > 0) {
      startGesture(true)
      return
    }

    gesture.current = null
    setDragging(false)
    if (event.type !== 'pointerup' || event.pointerType === 'mouse') return
    if (active.pinched || active.origin.zoom > MIN_ZOOM) return
    const step = swipeStep(event.clientX - active.start.x, event.clientY - active.start.y)
    if (step !== 0) show(step)
  }

  if (!image) return null

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`Visualização ampliada: ${image.title || 'imagem do projeto'}`}
      className={`overlay-viewer fixed inset-0 select-none overflow-hidden ${dialogLayerClass}`}
    >
      <div
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className={`absolute inset-x-0 bottom-24 top-20 flex touch-none items-center justify-center px-3 md:px-20 ${
          zoomed ? (dragging ? 'cursor-grabbing' : 'cursor-grab') : ''
        }`}
      >
        <div
          key={image.url}
          className={`flex h-full w-full items-center justify-center viewer-slide-${direction}`}
        >
          <Image
            ref={imageRef}
            src={image.url}
            alt={image.title || `Imagem ${index + 1} do projeto`}
            width={1600}
            height={1600}
            unoptimized
            loading="eager"
            draggable={false}
            className={`h-auto max-h-full w-auto max-w-full rounded-lg object-contain ${
              dragging ? '' : 'transition-transform duration-200 ease-out'
            }`}
            style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-3 sm:p-5">
        <p className="min-w-0 truncate text-sm font-semibold text-white">
          {zoomed ? '' : image.title}
        </p>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Fechar imagem"
          className={`pointer-events-auto ${controlClass}`}
        >
          <i className="fi fi-rr-cross-small flex text-2xl" aria-hidden="true" />
        </button>
      </div>

      {total > 1 && !zoomed && (
        <>
          <button
            type="button"
            onClick={() => show(-1)}
            aria-label="Imagem anterior"
            className={`absolute left-5 top-1/2 -translate-y-1/2 max-md:hidden ${controlClass}`}
          >
            <i className="fi fi-rr-angle-left flex text-lg" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => show(1)}
            aria-label="Próxima imagem"
            className={`absolute right-5 top-1/2 -translate-y-1/2 max-md:hidden ${controlClass}`}
          >
            <i className="fi fi-rr-angle-right flex text-lg" aria-hidden="true" />
          </button>
          <div className="pointer-events-none absolute inset-x-0 bottom-[calc(1.5rem+env(safe-area-inset-bottom))] flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={() => show(-1)}
              aria-label="Imagem anterior"
              className={`pointer-events-auto md:hidden ${controlClass}`}
            >
              <i className="fi fi-rr-angle-left flex text-lg" aria-hidden="true" />
            </button>
            <p
              aria-live="polite"
              className="min-w-16 rounded-lg border border-white/25 px-3 py-1.5 text-center text-sm font-semibold text-white"
            >
              {index + 1} / {total}
            </p>
            <button
              type="button"
              onClick={() => show(1)}
              aria-label="Próxima imagem"
              className={`pointer-events-auto md:hidden ${controlClass}`}
            >
              <i className="fi fi-rr-angle-right flex text-lg" aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </div>,
    document.body,
  )
}
