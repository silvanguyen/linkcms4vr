import type { ModelName } from './models'
import type { RequestScope } from './scope'

export type Where = Record<string, unknown>

/** Luật cho role bị giới hạn (CLIENT, EDITOR). SUPER_ADMIN và ADMIN không bị lọc. */
export interface ModelPolicy {
  /** null = không được đọc */
  read: ((s: RequestScope) => Where) | null
  /** null = không được ghi */
  write: ((s: RequestScope) => Where | null) | null
  /** Khóa ngoại được kiểm: bản ghi đích phải nằm trong phạm vi nhìn thấy */
  parents?: Record<string, ModelName>
  /** Quan hệ được phép include/select. Mọi quan hệ khác bị từ chối. */
  includes?: readonly string[]
}

const isClient = (s: RequestScope) => s.role === 'CLIENT'

const member = (s: RequestScope, edit = false): Where => ({
  members: { some: { userId: s.userId, ...(edit ? { access: 'EDIT' } : {}) } },
})

/** Project được gán; Client còn phải cùng organization */
const project = (s: RequestScope, edit = false): Where => ({
  ...(isClient(s) ? { organizationId: s.organizationId } : {}),
  ...member(s, edit),
})

/** Dữ liệu cấp tổ chức: Client thấy tổ chức mình, Editor thấy tổ chức có project được gán */
const orgOwned = (s: RequestScope): Where =>
  isClient(s) ? { organizationId: s.organizationId } : { organization: { projects: { some: member(s) } } }

const shared = (s: RequestScope): Where => ({ OR: [{ organizationId: null }, orgOwned(s)] })

/** Bảng con của project */
const projectChild = (parents: Record<string, ModelName>, includes: string[] = [], write = true): ModelPolicy => ({
  read: (s) => ({ project: { is: project(s) } }),
  write: write ? (s) => ({ project: { is: project(s, true) } }) : null,
  parents: { projectId: 'Project', ...parents },
  includes,
})

/** Lead: được gán vào project là xử lý được, không cần EDIT */
const leadChild: ModelPolicy = {
  read: (s) => ({ lead: { is: { project: { is: project(s) } } } }),
  write: (s) => ({ lead: { is: { project: { is: project(s) } } } }),
  parents: { leadId: 'Lead' },
  includes: ['lead'],
}

const menuRead = (s: RequestScope): Where => ({
  OR: [
    { organizationId: null, projectId: null },
    { ...orgOwned(s), projectId: null },
    { project: { is: project(s) } },
  ],
})
const menuWrite = (s: RequestScope): Where => {
  const inProject: Where = { project: { is: project(s, true) } }
  // Client được sửa menu cấp tổ chức của mình; menu global thì không
  return isClient(s) ? { OR: [{ organizationId: s.organizationId, projectId: null }, inProject] } : inProject
}

const mediaChild: ModelPolicy = {
  read: (s) => ({ media: { is: orgOwned(s) } }),
  write: (s) => ({ media: { is: orgOwned(s) } }),
  parents: { mediaId: 'Media' },
  includes: ['media'],
}

/** Model không có trong bảng này bị từ chối (RefreshToken, Invite, LoginAttempt, AuditLog, SystemSetting) */
export const POLICIES: Partial<Record<ModelName, ModelPolicy>> = {
  Organization: {
    read: (s) => (isClient(s) ? { id: s.organizationId } : { projects: { some: member(s) } }),
    write: null,
  },
  User: { read: (s) => ({ id: s.userId }), write: null, includes: ['organization'] },
  ProjectMember: { read: (s) => ({ project: { is: project(s) } }), write: null, includes: ['project'] },
  Project: {
    read: (s) => project(s),
    write: (s) => project(s, true),
    parents: {
      categoryId: 'Category', startSceneId: 'Scene', skinId: 'Skin', skinVersionId: 'SkinVersion',
      activeVersionId: 'ProjectVersion',
    },
    includes: [
      'scenes', 'versions', 'rooms', 'leadForms', 'leads', 'members', 'skin', 'skinVersion', 'startScene',
      'activeVersion', 'category', 'organization',
    ],
  },
  Scene: projectChild({ mediaId: 'Media', categoryId: 'Category' }, ['project', 'media', 'hotspots', 'category']),
  Hotspot: {
    read: (s) => ({ scene: { is: { project: { is: project(s) } } } }),
    write: (s) => ({ scene: { is: { project: { is: project(s, true) } } } }),
    parents: { sceneId: 'Scene', styleId: 'HotspotStyle', targetSceneId: 'Scene', roomId: 'Room' },
    includes: ['scene', 'style', 'targetScene', 'room'],
  },
  HotspotStyle: {
    read: (s) => ({ OR: [{ ...orgOwned(s), projectId: null }, { project: { is: project(s) } }] }),
    write: (s) => {
      const inProject: Where = { project: { is: project(s, true) } }
      return isClient(s) ? { OR: [{ organizationId: s.organizationId, projectId: null }, inProject] } : inProject
    },
    parents: { projectId: 'Project' },
  },
  ProjectVersion: projectChild({}, ['project']),
  Room: projectChild({ sceneId: 'Scene' }, ['media', 'scene']),
  RoomMedia: {
    read: (s) => ({ room: { is: { project: { is: project(s) } } } }),
    write: (s) => ({ room: { is: { project: { is: project(s, true) } } } }),
    parents: { roomId: 'Room', mediaId: 'Media' },
    includes: ['media'],
  },
  LeadForm: projectChild({}),
  Lead: {
    ...projectChild({ formId: 'LeadForm', roomId: 'Room' }, ['notes', 'deliveries', 'room', 'form']),
    write: (s) => ({ project: { is: project(s) } }),
  },
  LeadNote: leadChild,
  LeadDelivery: leadChild,
  AnalyticsEvent: projectChild({}, [], false),
  AnalyticsDaily: projectChild({}, [], false),
  Media: { read: orgOwned, write: orgOwned, parents: { folderId: 'MediaFolder' }, includes: ['folder', 'usages'] },
  MediaFolder: {
    read: orgOwned,
    write: orgOwned,
    parents: { parentId: 'MediaFolder' },
    includes: ['children', 'media', 'parent'],
  },
  UploadSession: mediaChild,
  MediaUsage: mediaChild,
  Skin: { read: shared, write: null, includes: ['currentVersion', 'versions'] },
  SkinVersion: { read: (s) => ({ skin: { is: shared(s) } }), write: null, includes: ['skin'] },
  Category: { read: shared, write: null },
  Menu: {
    read: menuRead,
    write: menuWrite,
    parents: { projectId: 'Project', baseMenuId: 'Menu' },
    includes: ['items'],
  },
  MenuItem: {
    read: (s) => ({ menu: { is: menuRead(s) } }),
    write: (s) => ({ menu: { is: menuWrite(s) } }),
    parents: { menuId: 'Menu', parentId: 'MenuItem', sceneId: 'Scene' },
    includes: ['children'],
  },
}
