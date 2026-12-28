import { z } from 'zod'

export const ADMIN_MESSAGE_TYPES = [
  'loadDocument', 'loadScene', 'setView', 'getView', 'setSkinParams',
  'upsertHotspot', 'removeHotspot', 'setEditorMode', 'select',
] as const
export const VIEWER_MESSAGE_TYPES = [
  'ready', 'sceneChanged', 'view', 'pointer', 'hotspotMoved', 'hotspotSelected', 'error',
] as const

const envelope = {
  source: z.literal('cms4vr'),
  v: z.literal(1),
  requestId: z.string().optional(),
  payload: z.unknown(),
}
export const AdminMessage = z.object({ ...envelope, type: z.enum(ADMIN_MESSAGE_TYPES) })
export const ViewerMessage = z.object({ ...envelope, type: z.enum(VIEWER_MESSAGE_TYPES) })
export type AdminMessage = z.infer<typeof AdminMessage>
export type ViewerMessage = z.infer<typeof ViewerMessage>
