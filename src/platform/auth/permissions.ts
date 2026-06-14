export const permissionCatalog = [
  'platform.manage',
  'tenant.manage',
  'branch.manage',
  'staff.manage',
  'customer.manage',
  'catalog.manage',
  'inventory.adjust',
  'inventory.transfer',
  'sales.quote',
  'sales.checkout',
  'sales.refund',
  'payments.capture',
  'reporting.view',
  'audit.view',
  'optical.prescription.manage',
  'optical.measurement.manage',
  'optical.lab.manage',
] as const

export type PermissionKey = (typeof permissionCatalog)[number]
