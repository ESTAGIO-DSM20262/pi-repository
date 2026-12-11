export const MIN_ZOOM = 1
export const MAX_ZOOM = 5

const WHEEL_ZOOM_STEP = 0.0012
const SWIPE_DISTANCE = 50

export type ViewerView = { zoom: number; x: number; y: number }

export type ViewerSize = { width: number; height: number }

export const INITIAL_VIEW: ViewerView = { zoom: MIN_ZOOM, x: 0, y: 0 }

export function clampZoom(zoom: number): number {
  return Math.min(Math.max(MIN_ZOOM, zoom), MAX_ZOOM)
}

export function zoomFromWheel(zoom: number, deltaY: number): number {
  return clampZoom(zoom - deltaY * WHEEL_ZOOM_STEP)
}

export function zoomFromPinch(startZoom: number, startDistance: number, distance: number): number {
  if (startDistance <= 0) return startZoom
  return clampZoom(startZoom * (distance / startDistance))
}

function clampAxis(offset: number, imageLength: number, stageLength: number, zoom: number) {
  const limit = Math.max(0, (imageLength * zoom - stageLength) / 2)
  if (limit === 0) return 0
  return Math.min(Math.max(offset, -limit), limit)
}

export function clampView(view: ViewerView, image: ViewerSize, stage: ViewerSize): ViewerView {
  const zoom = clampZoom(view.zoom)
  if (zoom === MIN_ZOOM) return INITIAL_VIEW
  return {
    zoom,
    x: clampAxis(view.x, image.width, stage.width, zoom),
    y: clampAxis(view.y, image.height, stage.height, zoom),
  }
}

export function wrapIndex(index: number, total: number): number {
  if (total <= 0) return 0
  return ((index % total) + total) % total
}

export function swipeStep(deltaX: number, deltaY: number): -1 | 0 | 1 {
  if (Math.abs(deltaX) < SWIPE_DISTANCE || Math.abs(deltaX) <= Math.abs(deltaY)) return 0
  return deltaX < 0 ? 1 : -1
}
