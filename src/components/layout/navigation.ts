import type { ComponentType } from 'react'
import {
  BarChart3, Bell, Building2, Calendar, CreditCard, DoorOpen, FileText, FolderOpen, Home, KeyRound, LayoutDashboard, MessageSquareWarning,
  PiggyBank, Receipt, Settings, Shield, UserCog, Users, Vote, Wallet,
} from 'lucide-react'
import type { Section } from '../../lib/permissions'

export interface NavItem {
  section: Section
  label: string
  path: string
  icon: ComponentType<{ className?: string }>
}

export const NAVIGATION: { title: string; items: NavItem[] }[] = [
  {
    title: '',
    items: [
      { section: 'dashboard', label: 'Общ преглед', path: '/dashboard', icon: LayoutDashboard },
      { section: 'myApartment', label: 'Моят имот', path: '/my-apartment', icon: Home },
      { section: 'myFees', label: 'Моите задължения', path: '/my-fees', icon: Receipt },
      { section: 'myPayments', label: 'Моите плащания', path: '/my-payments', icon: CreditCard },
    ],
  },
  {
    title: 'Имоти',
    items: [
      { section: 'buildings', label: 'Сградата', path: '/building', icon: Building2 },
      { section: 'apartments', label: 'Апартаменти', path: '/apartments', icon: DoorOpen },
      { section: 'owners', label: 'Собственици', path: '/owners', icon: KeyRound },
      { section: 'residents', label: 'Живущи', path: '/residents', icon: Users },
    ],
  },
  {
    title: 'Финанси',
    items: [
      { section: 'finances', label: 'Финанси на сградата', path: '/finances', icon: BarChart3 },
      { section: 'fees', label: 'Такси и правила', path: '/fees', icon: FileText },
      { section: 'assessments', label: 'Начисления', path: '/assessments', icon: Receipt },
      { section: 'payments', label: 'Плащания', path: '/payments', icon: CreditCard },
      { section: 'expenses', label: 'Разходи', path: '/expenses', icon: Wallet },
      { section: 'accounts', label: 'Каси и сметки', path: '/accounts', icon: Wallet },
      { section: 'funds', label: 'Целеви фондове', path: '/funds', icon: PiggyBank },
      { section: 'reports', label: 'Отчети', path: '/reports', icon: BarChart3 },
    ],
  },
  {
    title: 'Управление',
    items: [
      { section: 'meetings', label: 'Събрания', path: '/meetings', icon: Calendar },
      { section: 'voting', label: 'Гласувания', path: '/voting', icon: Vote },
      { section: 'announcements', label: 'Обявления', path: '/announcements', icon: Bell },
      { section: 'complaints', label: 'Сигнали', path: '/complaints', icon: MessageSquareWarning },
      { section: 'documents', label: 'Документи', path: '/documents', icon: FolderOpen },
    ],
  },
  {
    title: 'Система',
    items: [
      { section: 'users', label: 'Потребители', path: '/users', icon: UserCog },
      { section: 'audit', label: 'Одитен журнал', path: '/audit', icon: Shield },
      { section: 'settings', label: 'Настройки', path: '/settings', icon: Settings },
    ],
  },
]
