import type {
  AcquisitionType, AnnouncementType, ApartmentStatus, ApartmentType, AuditAction, AuditEntity, CalculationMethod, CashAccountType,
  ComplaintCategory, ComplaintPriority, ComplaintStatus, Distribution, DocumentAccess, DocumentCategory, Expense, ExpenseCategory, FeeCategory,
  MajorityRule, MeetingStatus, Payment, PaymentMethod, QuorumType, ResidencyStatus, TransactionType, UserRole, VoteChoice,
} from '../types/entities'
import type { Repeat } from './operations'
import type { AssessmentState } from './selectors'

export type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'warning' | 'info'
type Status<K extends string> = Record<K, { label: string; variant: BadgeVariant }>

export const ROLE: Record<UserRole, string> = {
  system_admin: 'Администратор', property_manager: 'Домоуправител', cashier: 'Касиер', board_member: 'Член на управителния съвет',
  owner: 'Собственик', resident: 'Живущ / наемател', auditor: 'Контрольор',
}
export const APARTMENT_TYPE: Record<ApartmentType, string> = {
  residential: 'Жилище', commercial: 'Търговски обект', office: 'Офис', garage: 'Гараж', storage: 'Склад',
}
export const APARTMENT_STATUS: Status<ApartmentStatus> = {
  occupied: { label: 'Обитаван', variant: 'success' }, vacant: { label: 'Свободен', variant: 'secondary' }, renovation: { label: 'В ремонт', variant: 'warning' },
}
export const ACQUISITION: Record<AcquisitionType, string> = { purchase: 'Покупка', inheritance: 'Наследство', donation: 'Дарение', other: 'Друго' }
export const RESIDENCY: Record<ResidencyStatus, string> = { owner: 'Собственик', tenant: 'Наемател', family: 'Член на семейството', other: 'Друго' }
export const FEE_CATEGORY: Record<FeeCategory, string> = {
  monthly: 'Месечна', extraordinary: 'Извънредна', repair_fund: 'Ремонтен фонд', target_fund: 'Целеви фонд', penalty: 'Лихва', other: 'Друга',
}
export const REPEAT: Record<Repeat, string> = {
  monthly: 'Всеки месец, автоматично', once: 'Само веднъж', manual: 'Само ръчно',
}
export const CALCULATION: Record<CalculationMethod, string> = {
  per_person: 'На живущ', fixed: 'Еднакво за всеки апартамент', ideal_parts: 'По идеални части', area: 'По площ', split: 'Обща сума, разделена между всички', hybrid: 'Комбинирано',
}
export const DISTRIBUTION: Record<Distribution, string> = {
  per_person: 'По брой живущи', equal: 'Поравно', ideal_parts: 'По идеални части', area: 'По площ',
}
export const CHARGE_STATE: Status<AssessmentState> = {
  paid: { label: 'Платено', variant: 'success' }, partial: { label: 'Частично платено', variant: 'warning' }, unpaid: { label: 'За плащане', variant: 'info' },
  overdue: { label: 'Просрочено', variant: 'destructive' }, cancelled: { label: 'Анулирано', variant: 'secondary' },
}
export const PAYMENT_METHOD: Record<PaymentMethod, string> = { cash: 'В брой', bank_transfer: 'Банков превод', card: 'Карта', other: 'Друго' }
export const PAYMENT_STATUS: Status<Payment['status']> = {
  completed: { label: 'Получено', variant: 'success' }, storno: { label: 'Сторнирано', variant: 'destructive' },
}
export const ACCOUNT_TYPE: Record<CashAccountType, string> = {
  cash: 'Каса в брой', bank: 'Банкова сметка', maintenance_fund: 'Фонд поддръжка', repair_fund: 'Ремонтен фонд', target_fund: 'Целеви фонд',
}
export const TRANSACTION_TYPE: Record<TransactionType, string> = {
  income: 'Приход', income_reversal: 'Сторно на приход', expense: 'Разход', expense_reversal: 'Сторно на разход',
  transfer_in: 'Получен трансфер', transfer_out: 'Изпратен трансфер', adjustment: 'Корекция',
}
export const EXPENSE_CATEGORY: Record<ExpenseCategory, string> = {
  utility: 'Ток и вода', cleaning: 'Почистване', elevator: 'Асансьор', maintenance: 'Поддръжка', repair: 'Ремонт',
  management: 'Управление', insurance: 'Застраховка', legal: 'Правни услуги', other: 'Други',
}
export const EXPENSE_STATUS: Status<Expense['status']> = {
  pending: { label: 'Неплатен', variant: 'warning' }, paid: { label: 'Платен', variant: 'success' }, cancelled: { label: 'Анулиран', variant: 'secondary' },
}
export const MEETING_STATUS: Status<MeetingStatus> = {
  draft: { label: 'Чернова', variant: 'secondary' }, published: { label: 'Обявено', variant: 'info' }, in_progress: { label: 'В ход', variant: 'warning' },
  completed: { label: 'Проведено', variant: 'success' }, cancelled: { label: 'Отменено', variant: 'destructive' },
}
export const MEETING_TYPE = { ordinary: 'Редовно', extraordinary: 'Извънредно' } as const
export const QUORUM: Record<QuorumType, string> = {
  two_thirds: 'Поне 2/3 от идеалните части', simple_majority: 'Над 50% от идеалните части', custom: 'Друг процент',
}
export const MAJORITY: Record<MajorityRule, string> = {
  half_represented: 'Над 50% от представените', half_total: 'Над 50% от всички', two_thirds_total: 'Поне 2/3 от всички',
}
export const VOTE: Record<VoteChoice, string> = { for: 'За', against: 'Против', abstain: 'Въздържал се' }
export const ANNOUNCEMENT_TYPE: Status<AnnouncementType> = {
  info: { label: 'Информация', variant: 'secondary' }, warning: { label: 'Внимание', variant: 'warning' }, urgent: { label: 'Спешно', variant: 'destructive' },
  meeting: { label: 'Събрание', variant: 'info' }, payment: { label: 'Плащане', variant: 'info' }, maintenance: { label: 'Поддръжка', variant: 'warning' },
}
export const COMPLAINT_CATEGORY: Record<ComplaintCategory, string> = {
  maintenance: 'Поддръжка', noise: 'Шум', cleanliness: 'Чистота', safety: 'Сигурност', parking: 'Паркиране', other: 'Друго',
}
export const COMPLAINT_PRIORITY: Status<ComplaintPriority> = {
  low: { label: 'Нисък', variant: 'secondary' }, medium: { label: 'Среден', variant: 'outline' }, high: { label: 'Висок', variant: 'warning' }, urgent: { label: 'Спешен', variant: 'destructive' },
}
export const COMPLAINT_STATUS: Status<ComplaintStatus> = {
  open: { label: 'Нов', variant: 'info' }, in_progress: { label: 'В процес', variant: 'warning' }, resolved: { label: 'Решен', variant: 'success' }, rejected: { label: 'Отхвърлен', variant: 'secondary' },
}
export const DOCUMENT_CATEGORY: Record<DocumentCategory, string> = {
  protocol: 'Протокол', contract: 'Договор', invoice: 'Фактура', act: 'Акт', correspondence: 'Кореспонденция', legal: 'Правен', technical: 'Технически', other: 'Друг',
}
export const DOCUMENT_ACCESS: Record<DocumentAccess, string> = {
  public: 'Всички', owners: 'Собственици и управление', board: 'Управителен съвет', management: 'Само домоуправител',
}
export const AUDIT_ACTION: Status<AuditAction> = {
  create: { label: 'Създаване', variant: 'success' }, update: { label: 'Промяна', variant: 'info' }, delete: { label: 'Изтриване', variant: 'destructive' },
  cancel: { label: 'Анулиране', variant: 'destructive' }, storno: { label: 'Сторно', variant: 'destructive' }, payment: { label: 'Плащане', variant: 'success' },
  assessment: { label: 'Изпращане на такса', variant: 'info' }, transfer: { label: 'Трансфер', variant: 'info' }, vote: { label: 'Гласуване', variant: 'info' },
  login: { label: 'Вход', variant: 'secondary' }, logout: { label: 'Изход', variant: 'secondary' },
}
export const AUDIT_ENTITY: Record<AuditEntity, string> = {
  users: 'Потребител', buildings: 'Сграда', apartments: 'Апартамент', owners: 'Собственик', ownerships: 'Собственост',
  residents: 'Живущ', feeTypes: 'Такса', feeRules: 'Цена на такса', assessments: 'Изпратена такса', assessmentItems: 'Задължение', payments: 'Плащане',
  cashAccounts: 'Каса', transactions: 'Движение', expenses: 'Разход', recurringExpenses: 'Месечен разход', suppliers: 'Доставчик', targetFunds: 'Целеви фонд', meetings: 'Събрание',
  votes: 'Глас', announcements: 'Обявление', complaints: 'Сигнал', documents: 'Документ', auditLogs: 'Журнал', session: 'Сесия',
}

export const optionsOf = <K extends string>(labels: Record<K, string | { label: string }>) =>
  (Object.entries(labels) as [K, string | { label: string }][]).map(([value, label]) => ({ value, label: typeof label === 'string' ? label : label.label }))
