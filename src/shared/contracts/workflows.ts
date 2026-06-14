export const verticalModuleCatalog = ['optical', 'pharmacy', 'beauty', 'medical-supplies'] as const

export const orderStatusCatalog = [
  'draft',
  'confirmed',
  'in-fulfillment',
  'ready',
  'collected',
  'cancelled',
  'refunded',
] as const

export const labStatusCatalog = [
  'awaiting-stock',
  'in-lab',
  'quality-check',
  'ready-for-pickup',
  'delivered',
  'remake-in-progress',
] as const

export type VerticalModuleKey = (typeof verticalModuleCatalog)[number]
