import { describe, expect, it } from 'vitest'
import {
  clampView,
  INITIAL_VIEW,
  swipeStep,
  wrapIndex,
  zoomFromPinch,
  zoomFromWheel,
} from './image-viewer'

const stage = { width: 1000, height: 600 }
const image = { width: 800, height: 450 }

describe('visualizador de imagens', () => {
  it('aproxima ao rolar para cima e afasta ao rolar para baixo', () => {
    expect(zoomFromWheel(1, -500)).toBeCloseTo(1.6)
    expect(zoomFromWheel(1.6, 500)).toBeCloseTo(1)
  })

  it('mantém o zoom entre 1 e 5', () => {
    expect(zoomFromWheel(1, 500)).toBe(1)
    expect(zoomFromWheel(4.9, -5000)).toBe(5)
  })

  it('amplia na proporção do movimento de pinça', () => {
    expect(zoomFromPinch(1, 100, 250)).toBe(2.5)
    expect(zoomFromPinch(2, 200, 100)).toBe(1)
    expect(zoomFromPinch(2, 0, 100)).toBe(2)
  })

  it('volta ao centro quando não há zoom', () => {
    expect(clampView({ zoom: 1, x: 200, y: -90 }, image, stage)).toEqual(INITIAL_VIEW)
  })

  it('não deixa arrastar a imagem para fora da área', () => {
    expect(clampView({ zoom: 2, x: 900, y: -900 }, image, stage)).toEqual({
      zoom: 2,
      x: 300,
      y: -150,
    })
  })

  it('não desloca no eixo em que a imagem ampliada ainda cabe', () => {
    expect(clampView({ zoom: 1.5, x: 80, y: 20 }, { width: 300, height: 600 }, stage)).toEqual({
      zoom: 1.5,
      x: 0,
      y: 20,
    })
  })

  it('dá a volta ao passar da última ou antes da primeira imagem', () => {
    expect(wrapIndex(3, 3)).toBe(0)
    expect(wrapIndex(-1, 3)).toBe(2)
    expect(wrapIndex(1, 3)).toBe(1)
    expect(wrapIndex(1, 0)).toBe(0)
  })

  it('troca de imagem só em arrastos horizontais longos', () => {
    expect(swipeStep(-80, 10)).toBe(1)
    expect(swipeStep(80, -10)).toBe(-1)
    expect(swipeStep(30, 0)).toBe(0)
    expect(swipeStep(80, 120)).toBe(0)
  })
})
