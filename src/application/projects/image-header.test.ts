import { describe, expect, it } from 'vitest'
import { readImageHeader } from './image-header'

function png(width: number, height: number) {
  const bytes = new Uint8Array(33)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0)
  bytes.set([0, 0, 0, 13], 8)
  bytes.set([0x49, 0x48, 0x44, 0x52], 12)
  new DataView(bytes.buffer).setUint32(16, width)
  new DataView(bytes.buffer).setUint32(20, height)
  return bytes
}

function jpeg(width: number, height: number) {
  const app0 = [0xff, 0xe0, 0x00, 0x10, ...new Array(14).fill(0)]
  const sof = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff]
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof, ...new Array(12).fill(0), 0xff, 0xd9])
}

function riff(chunk: string, payload: number[]) {
  const bytes = new Uint8Array(20 + payload.length)
  bytes.set(
    [...'RIFF'].map((char) => char.charCodeAt(0)),
    0,
  )
  bytes.set(
    [...'WEBP'].map((char) => char.charCodeAt(0)),
    8,
  )
  bytes.set(
    [...chunk].map((char) => char.charCodeAt(0)),
    12,
  )
  bytes.set(payload, 20)
  return bytes
}

function webpLossy(width: number, height: number) {
  return riff('VP8 ', [
    0,
    0,
    0,
    0x9d,
    0x01,
    0x2a,
    width & 0xff,
    width >> 8,
    height & 0xff,
    height >> 8,
  ])
}

function webpLossless(width: number, height: number) {
  const w = width - 1
  const h = height - 1
  return riff('VP8L', [
    0x2f,
    w & 0xff,
    ((w >> 8) & 0x3f) | ((h & 0x03) << 6),
    (h >> 2) & 0xff,
    (h >> 10) & 0x0f,
    0,
    0,
    0,
    0,
    0,
  ])
}

function webpExtended(width: number, height: number) {
  const w = width - 1
  const h = height - 1
  return riff('VP8X', [
    0,
    0,
    0,
    0,
    w & 0xff,
    (w >> 8) & 0xff,
    (w >> 16) & 0xff,
    h & 0xff,
    (h >> 8) & 0xff,
    (h >> 16) & 0xff,
  ])
}

describe('readImageHeader', () => {
  it('lê formato e dimensões de PNG', () => {
    expect(readImageHeader(png(1280, 720))).toMatchObject({
      format: 'png',
      mimeType: 'image/png',
      extension: 'png',
      width: 1280,
      height: 720,
    })
  })

  it('lê formato e dimensões de JPEG depois de outros segmentos', () => {
    expect(readImageHeader(jpeg(1080, 1920))).toMatchObject({
      format: 'jpeg',
      mimeType: 'image/jpeg',
      extension: 'jpg',
      width: 1080,
      height: 1920,
    })
  })

  it('lê as três variantes de WEBP', () => {
    expect(readImageHeader(webpLossy(800, 600))).toMatchObject({ width: 800, height: 600 })
    expect(readImageHeader(webpLossless(4000, 3000))).toMatchObject({ width: 4000, height: 3000 })
    expect(readImageHeader(webpExtended(5000, 400))).toMatchObject({
      format: 'webp',
      width: 5000,
      height: 400,
    })
  })

  it('rejeita conteúdo que não é imagem suportada', () => {
    expect(
      readImageHeader(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')),
    ).toBeNull()
    expect(readImageHeader(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]))).toBeNull()
    expect(readImageHeader(new Uint8Array())).toBeNull()
  })
})
