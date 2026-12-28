import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Hotspot, TourDocument } from '@cms4vr/contracts'
import { buildTour, type BuildOptions } from '../../src'

const read = (file: string) => readFileSync(join(__dirname, file), 'utf8')

export const fullTour = (): TourDocument => JSON.parse(read('full-tour.json')) as TourDocument
export const attackStrings = JSON.parse(read('attack-strings.json')) as string[]
export const skin = (name: string): string => read(`skins/${name}.xml`)
export const uuid = (prefix: string, n: number): string => `${prefix}-0000-4000-8000-${String(n).padStart(12, '0')}`
export const both = (text: string) => ({ vi: text, en: text })

export function build(doc: TourDocument, options: Partial<BuildOptions> = {}) {
  const result = buildTour(doc, { mode: 'publish', ...options })
  return { ...result, file: (path: string) => result.files.find((f) => f.path === path)?.content ?? '' }
}

/** Tour một scene chỉ có hotspot đưa vào */
export function tourWith(hotspots: Hotspot[]): TourDocument {
  const doc = fullTour()
  doc.scenes = [{ ...doc.scenes[2]!, id: doc.project.startSceneId, hotspots }]
  doc.menu = []
  return doc
}
