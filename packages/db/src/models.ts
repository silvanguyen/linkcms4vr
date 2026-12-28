/** Quan hệ của từng model (field → model đích). Test đối chiếu bảng này với schema.prisma. */
export const RELATIONS = {
  Organization: {
    users: 'User', categories: 'Category', menus: 'Menu', mediaFolders: 'MediaFolder', media: 'Media',
    skins: 'Skin', projects: 'Project', hotspotStyles: 'HotspotStyle',
  },
  User: {
    organization: 'Organization', refreshTokens: 'RefreshToken', invites: 'Invite', memberships: 'ProjectMember',
    createdMedia: 'Media', createdProjects: 'Project', skinVersions: 'SkinVersion', publishedVersions: 'ProjectVersion',
  },
  RefreshToken: { user: 'User' },
  Invite: { user: 'User' },
  LoginAttempt: {},
  AuditLog: {},
  Category: { organization: 'Organization', parent: 'Category', children: 'Category', projects: 'Project', scenes: 'Scene' },
  Menu: { organization: 'Organization', project: 'Project', baseMenu: 'Menu', overrides: 'Menu', items: 'MenuItem' },
  MenuItem: { menu: 'Menu', parent: 'MenuItem', children: 'MenuItem', scene: 'Scene' },
  MediaFolder: { organization: 'Organization', parent: 'MediaFolder', children: 'MediaFolder', media: 'Media' },
  Media: {
    organization: 'Organization', folder: 'MediaFolder', createdBy: 'User', uploadSessions: 'UploadSession',
    usages: 'MediaUsage', scenes: 'Scene', rooms: 'RoomMedia',
  },
  UploadSession: { media: 'Media' },
  MediaUsage: { media: 'Media' },
  Skin: {
    organization: 'Organization', clonedFrom: 'Skin', clones: 'Skin', currentVersion: 'SkinVersion',
    versions: 'SkinVersion', projects: 'Project',
  },
  SkinVersion: { skin: 'Skin', createdBy: 'User', currentOf: 'Skin', projects: 'Project' },
  Project: {
    organization: 'Organization', category: 'Category', startScene: 'Scene', skin: 'Skin', skinVersion: 'SkinVersion',
    activeVersion: 'ProjectVersion', createdBy: 'User', members: 'ProjectMember', scenes: 'Scene', menus: 'Menu',
    hotspotStyles: 'HotspotStyle', versions: 'ProjectVersion', rooms: 'Room', leadForms: 'LeadForm',
    leads: 'Lead', events: 'AnalyticsEvent', daily: 'AnalyticsDaily',
  },
  ProjectMember: { project: 'Project', user: 'User' },
  Scene: {
    project: 'Project', media: 'Media', category: 'Category', startOf: 'Project', hotspots: 'Hotspot',
    incoming: 'Hotspot', menuItems: 'MenuItem', rooms: 'Room',
  },
  HotspotStyle: { organization: 'Organization', project: 'Project', hotspots: 'Hotspot' },
  Hotspot: { scene: 'Scene', style: 'HotspotStyle', targetScene: 'Scene', room: 'Room' },
  ProjectVersion: { project: 'Project', publishedBy: 'User', activeOf: 'Project' },
  Room: { project: 'Project', scene: 'Scene', media: 'RoomMedia', hotspots: 'Hotspot', leads: 'Lead' },
  RoomMedia: { room: 'Room', media: 'Media' },
  LeadForm: { project: 'Project', leads: 'Lead' },
  Lead: { project: 'Project', form: 'LeadForm', room: 'Room', notes: 'LeadNote', deliveries: 'LeadDelivery' },
  LeadNote: { lead: 'Lead' },
  LeadDelivery: { lead: 'Lead' },
  AnalyticsEvent: { project: 'Project' },
  AnalyticsDaily: { project: 'Project' },
  SystemSetting: {},
} as const satisfies Record<string, Record<string, string>>

export type ModelName = keyof typeof RELATIONS
