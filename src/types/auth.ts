import type { UserRole } from './entities'
import type { NavItem } from './ui'

export type { UserRole } from './entities'
export type { NavItem } from './ui'

export interface AuthState {
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
}

export interface AuthUser {
  id: string
  email: string
  name: string
  role: UserRole
  buildingIds?: string[]
  avatarUrl?: string
}

export interface LoginCredentials {
  email: string
  password: string
}

export interface DemoAccount {
  role: UserRole
  email: string
  password: string
  name: string
  description: string
  buildingIds?: string[]
}

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    role: 'system_admin',
    email: 'admin@smartvhod.bg',
    password: 'demo123',
    name: 'Системен администратор',
    description: 'Пълен достъп до всички сгради и системни настройки',
    buildingIds: [],
  },
  {
    role: 'property_manager',
    email: 'manager@smartvhod.bg',
    password: 'demo123',
    name: 'Управляващ на имоти',
    description: 'Пълно управление на назначените сгради',
    buildingIds: ['bld-1', 'bld-2'],
  },
  {
    role: 'cashier',
    email: 'cashier@smartvhod.bg',
    password: 'demo123',
    name: 'Касиер',
    description: 'Само финансови операции - плащания, разходи, сметки',
    buildingIds: ['bld-1'],
  },
  {
    role: 'board_member',
    email: 'board@smartvhod.bg',
    password: 'demo123',
    name: 'Член на управата',
    description: 'Достъп до отчети, събрания, решения',
    buildingIds: ['bld-1'],
  },
  {
    role: 'owner',
    email: 'owner@smartvhod.bg',
    password: 'demo123',
    name: 'Собственик',
    description: 'Собствени апартаменти, плащания, събрания, гласуване',
    buildingIds: ['bld-1'],
  },
  {
    role: 'resident',
    email: 'resident@smartvhod.bg',
    password: 'demo123',
    name: 'Наемник/Ползвател',
    description: 'Информация за собствения апартамент, жалби, съобщения',
    buildingIds: ['bld-1'],
  },
  {
    role: 'auditor',
    email: 'auditor@smartvhod.bg',
    password: 'demo123',
    name: 'Ревизор',
    description: 'Само четене на финансова информация',
    buildingIds: ['bld-1', 'bld-2'],
  },
]

export const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  system_admin: ['*'],
  property_manager: [
    'buildings:read',
    'buildings:write',
    'apartments:read',
    'apartments:write',
    'owners:read',
    'owners:write',
    'residents:read',
    'residents:write',
    'fees:read',
    'fees:write',
    'assessments:read',
    'assessments:write',
    'payments:read',
    'payments:write',
    'expenses:read',
    'expenses:write',
    'accounts:read',
    'accounts:write',
    'reports:read',
    'reports:write',
    'meetings:read',
    'meetings:write',
    'announcements:read',
    'announcements:write',
    'complaints:read',
    'complaints:write',
    'documents:read',
    'documents:write',
    'audit:read',
    'target_funds:read',
    'target_funds:write',
  ],
  cashier: [
    'buildings:read',
    'apartments:read',
    'owners:read',
    'fees:read',
    'assessments:read',
    'payments:read',
    'payments:write',
    'expenses:read',
    'expenses:write',
    'accounts:read',
    'accounts:write',
    'reports:read',
    'target_funds:read',
    'target_funds:write',
  ],
  board_member: [
    'buildings:read',
    'apartments:read',
    'owners:read',
    'residents:read',
    'fees:read',
    'assessments:read',
    'payments:read',
    'expenses:read',
    'accounts:read',
    'reports:read',
    'meetings:read',
    'meetings:write',
    'announcements:read',
    'announcements:write',
    'documents:read',
    'audit:read',
    'target_funds:read',
    'decisions:read',
    'decisions:write',
  ],
  owner: [
    'my_apartments:read',
    'my_payments:read',
    'my_payments:write',
    'my_assessments:read',
    'meetings:read',
    'meetings:vote',
    'announcements:read',
    'complaints:read',
    'complaints:write',
    'documents:read',
  ],
  resident: [
    'my_apartment:read',
    'announcements:read',
    'complaints:read',
    'complaints:write',
    'documents:read',
  ],
  auditor: [
    'buildings:read',
    'apartments:read',
    'owners:read',
    'fees:read',
    'assessments:read',
    'payments:read',
    'expenses:read',
    'accounts:read',
    'reports:read',
    'audit:read',
    'target_funds:read',
  ],
}

export function hasPermission(role: UserRole, permission: string): boolean {
  const permissions = ROLE_PERMISSIONS[role] || []
  return permissions.includes('*') || permissions.includes(permission)
}

export function getNavItemsForRole(role: UserRole): NavItem[] {
  const allNavItems: NavItem[] = [
    { key: 'dashboard', label: 'Начало', icon: 'home', permission: 'dashboard:read' },
    { key: 'buildings', label: 'Сгради', icon: 'building', permission: 'buildings:read' },
    { key: 'apartments', label: 'Апартаменти', icon: 'building-2', permission: 'apartments:read' },
    { key: 'owners', label: 'Собственици', icon: 'users', permission: 'owners:read' },
    { key: 'residents', label: 'Наемници', icon: 'user', permission: 'residents:read' },
    {
      key: 'finance',
      label: 'Финанси',
      icon: 'credit-card',
      permission: 'fees:read',
      children: [
        { key: 'fees', label: 'Такси и правила', icon: 'settings', permission: 'fees:read' },
        { key: 'assessments', label: 'Начисления', icon: 'file-text', permission: 'assessments:read' },
        { key: 'payments', label: 'Плащания', icon: 'credit-card', permission: 'payments:read' },
        { key: 'accounts', label: 'Касови сметки', icon: 'banknote', permission: 'accounts:read' },
        { key: 'expenses', label: 'Разходи', icon: 'receipt', permission: 'expenses:read' },
        { key: 'reports', label: 'Отчети', icon: 'bar-chart', permission: 'reports:read' },
        { key: 'target-funds', label: 'Целеви фондове', icon: 'piggy-bank', permission: 'target_funds:read' },
      ],
    },
    {
      key: 'meetings',
      label: 'Събрания',
      icon: 'users-round',
      permission: 'meetings:read',
    },
    { key: 'announcements', label: 'Обявления', icon: 'megaphone', permission: 'announcements:read' },
    { key: 'complaints', label: 'Жалби/Заявки', icon: 'alert-triangle', permission: 'complaints:read' },
    { key: 'documents', label: 'Документи', icon: 'folder', permission: 'documents:read' },
    { key: 'audit', label: 'Ревизия', icon: 'shield', permission: 'audit:read' },
    { key: 'settings', label: 'Настройки', icon: 'settings', permission: 'settings:read' },
  ]

  return allNavItems.filter((item) => {
    if (!item.permission) return true
    return hasPermission(role, item.permission)
  }).map((item) => ({
    ...item,
    children: item.children?.filter((child) => child.permission && hasPermission(role, child.permission))
  })).filter((item) => !item.children || item.children.length > 0 || !item.permission || hasPermission(role, item.permission))
}