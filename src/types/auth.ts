import type { UserRole } from './entities'

/** Prototype only: there is no server, so every account shares this password. */
export const DEMO_PASSWORD = 'demo123'

export const DEMO_ACCOUNTS: { role: UserRole; email: string; description: string }[] = [
  { role: 'property_manager', email: 'manager@smartvhod.bg', description: 'Пълно управление на сградите' },
  { role: 'owner', email: 'owner@smartvhod.bg', description: 'Имоти, задължения, гласуване' },
  { role: 'cashier', email: 'cashier@smartvhod.bg', description: 'Плащания, разходи, каси' },
  { role: 'board_member', email: 'board@smartvhod.bg', description: 'Отчети, събрания, решения' },
  { role: 'resident', email: 'resident@smartvhod.bg', description: 'Съобщения и сигнали' },
  { role: 'auditor', email: 'auditor@smartvhod.bg', description: 'Преглед на финансите' },
  { role: 'system_admin', email: 'admin@smartvhod.bg', description: 'Потребители и всички сгради' },
]
