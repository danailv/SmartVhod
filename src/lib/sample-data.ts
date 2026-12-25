import type {
  AgendaItem, Apartment, AppState, Assessment, AssessmentItem, Expense, ExpenseCategory, FeeRates, Owner, Payment,
  PaymentAllocation, Resident, Transaction, Vote, VoteChoice,
} from '../types/entities'
import { describeRates } from './operations'
import { endOfPeriod, lastPeriods, nextPeriod, sum, toDateString, today } from './utils'

const MONTHS = 8

/** Demo data with dates relative to today, so the app never looks out of date. */
export function createSampleData(): AppState {
  const now = new Date()
  const createdAt = new Date(now.getFullYear(), now.getMonth() - MONTHS, 1, 9).toISOString()
  const base = { createdAt, updatedAt: createdAt }
  const daysFromNow = (days: number, hour = 9, minute = 0) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, hour, minute)
  const isoDays = (days: number, hour?: number) => daysFromNow(days, hour).toISOString()
  const stamp = (days: number) => ({ createdAt: isoDays(days), updatedAt: isoDays(days) })

  // ─── Buildings and people ──────────────────────────────────────────────────
  const buildings = [
    { ...base, id: 'bld-1', name: 'ЖК „Слънчев бряг“', address: 'ул. Морска 15', city: 'Варна', postalCode: '9000', totalFloors: 8, managerId: 'usr-manager' },
  ]

  const layouts = [
    { buildingId: 'bld-1', prefix: 'А', floors: 8, units: [{ area: 85, idealParts: 3.3838 }, { area: 72, idealParts: 2.8662 }] },
    { buildingId: 'bld-1', prefix: 'Б', floors: 8, units: [{ area: 85, idealParts: 3.3838 }, { area: 72, idealParts: 2.8662 }] },
  ]
  const apartments: Apartment[] = []
  for (const { buildingId, prefix, floors, units } of layouts) {
    for (let floor = 1; floor <= floors; floor++) {
      units.forEach((unit, index) => apartments.push({
        ...base, ...unit, id: `apt-${apartments.length + 1}`, buildingId, number: `${prefix}-${floor}${index + 1}`, floor,
        type: 'residential', status: 'occupied',
      }))
    }
  }
  apartments[31]!.status = 'vacant'

  const person = (id: string, firstName: string, lastName: string, email: string, phone: string, address: string): Owner =>
    ({ ...base, id, firstName, lastName, email, phone, address, isCompany: false })
  const owners: Owner[] = [
    person('own-1', 'Иван', 'Петров', 'ivan.petrov@example.bg', '+359 00 000 0001', 'ул. Царево 10, София'),
    person('own-2', 'Мария', 'Георгиева', 'maria.georgieva@example.bg', '+359 00 000 0002', 'бул. България 25, Пловдив'),
    person('own-3', 'Петър', 'Иванов', 'petar.ivanov@example.bg', '+359 00 000 0003', 'ул. Независимост 5, Варна'),
    person('own-4', 'Елена', 'Димитрова', 'elena.dimitrova@example.bg', '+359 00 000 0004', 'ул. Сливница 12, Бургас'),
    person('own-5', 'Георги', 'Стоянов', 'georgi.stoyanov@example.bg', '+359 00 000 0005', 'ул. Хан Аспарух 8, Русе'),
    person('own-6', 'Стефания', 'Николова', 'stefania.nikolova@example.bg', '+359 00 000 0006', 'бул. Цар Освободител 30, София'),
    person('own-7', 'Александър', 'Христов', 'alex.hristov@example.bg', '+359 00 000 0007', 'ул. Граф Игнатиев 15, Пловдив'),
    person('own-8', 'Надежда', 'Михайлова', 'nadezhda.mihaylova@example.bg', '+359 00 000 0008', 'ул. Княз Борис I 20, Варна'),
    person('own-9', 'Димитър', 'Колев', 'dimitar.kolev@example.bg', '+359 00 000 0009', 'бул. Княгиня Мария Луиза 5, София'),
    person('own-10', 'Румяна', 'Василева', 'rumyana.vasileva@example.bg', '+359 00 000 0010', 'ул. Александровска 40, Бургас'),
    { ...person('own-11', 'Николай', 'Иванов', 'office@ivanov.example.bg', '+359 00 000 0011', 'ул. Търговска 5, София'), isCompany: true, companyName: 'Иванов ООД', vatNumber: 'BG123456789' },
    { ...person('own-12', 'Силвия', 'Петрова', 'contact@petrov.example.bg', '+359 00 000 0012', 'бул. Христо Ботев 10, Варна'), isCompany: true, companyName: 'Петров ЕООД', vatNumber: 'BG987654321' },
  ]
  const ownerships = apartments.map((apartment, i) => ({
    ...base, id: `osh-${i + 1}`, ownerId: owners[i % owners.length]!.id, apartmentId: apartment.id, share: 100,
    startDate: '2023-01-01', acquisitionType: 'purchase' as const,
  }))
  // One apartment shared by two owners
  ownerships[1]!.share = 50
  ownerships.push({ ...ownerships[1]!, id: 'osh-shared', ownerId: 'own-3' })

  const tenants: [string, string, string, string][] = [
    ['Стефан', 'Дименов', 'stefan.dimenov@example.bg', '+359 00 000 0013'], ['Петя', 'Димитрова', 'petya.dimitrova@example.bg', '+359 00 000 0014'],
    ['Михаил', 'Тодоров', 'mihail.todorov@example.bg', '+359 00 000 0015'], ['Анна', 'Стефанова', 'anna.stefanova@example.bg', '+359 00 000 0016'],
    ['Борис', 'Краев', 'boris.kraev@example.bg', '+359 00 000 0017'], ['Васил', 'Пенев', 'vasil.penev@example.bg', '+359 00 000 0018'],
    ['Елена', 'Пенева', 'elena.peneva@example.bg', '+359 00 000 0019'], ['Иван', 'Марков', 'ivan.markov@example.bg', '+359 00 000 0020'],
  ]
  const residents: Resident[] = [
    ...owners.slice(0, 10).map((o, i): Resident => ({
      ...base, id: `res-${i + 1}`, firstName: o.firstName, lastName: o.lastName, email: o.email, phone: o.phone,
      residencyStatus: 'owner', apartmentId: `apt-${i + 1}`, moveInDate: '2023-02-01',
    })),
    ...tenants.map(([firstName, lastName, email, phone], i): Resident => ({
      ...base, id: `res-${i + 11}`, firstName, lastName, email, phone, residencyStatus: i === 6 ? 'family' : 'tenant',
      apartmentId: `apt-${i < 5 ? i + 11 : [17, 17, 19][i - 5]}`, moveInDate: '2024-05-01',
    })),
  ]

  const user = (id: string, name: string, role: AppState['users'][number]['role'], email: string, buildingIds: string[]) =>
    ({ ...base, id, name, role, email, buildingIds, isActive: true })
  const users: AppState['users'] = [
    user('usr-admin', 'Калин Андреев', 'system_admin', 'admin@example.bg', []),
    user('usr-manager', 'Виктория Маринова', 'property_manager', 'manager@example.bg', ['bld-1']),
    user('usr-cashier', 'Десислава Илиева', 'cashier', 'cashier@example.bg', ['bld-1']),
    user('usr-board', 'Пламен Радев', 'board_member', 'board@example.bg', ['bld-1']),
    { ...user('usr-owner', 'Иван Петров', 'owner', 'owner@example.bg', []), ownerId: 'own-1' },
    { ...user('usr-resident', 'Стефан Дименов', 'resident', 'resident@example.bg', []), residentId: 'res-11' },
    user('usr-auditor', 'Теодора Савова', 'auditor', 'auditor@example.bg', ['bld-1']),
  ]

  // ─── Fees ──────────────────────────────────────────────────────────────────
  const feeTypes: AppState['feeTypes'] = [
    { ...base, id: 'ft-1', code: 'MONTHLY', name: 'Месечна вноска за поддръжка', description: 'Поддръжка на общите части', category: 'monthly', defaultCalculationMethod: 'ideal_parts', isActive: true },
    { ...base, id: 'ft-2', code: 'REPAIR_FUND', name: 'Фонд „Ремонт и обновяване“', description: 'Вноска за ремонтния фонд', category: 'repair_fund', defaultCalculationMethod: 'ideal_parts', isActive: true },
    { ...base, id: 'ft-3', code: 'CLEANING', name: 'Почистване', description: 'Почистване на стълбището', category: 'monthly', defaultCalculationMethod: 'fixed', isActive: true },
    { ...base, id: 'ft-4', code: 'EXTRAORDINARY', name: 'Извънредна вноска', description: 'Еднократна вноска за голям ремонт', category: 'extraordinary', defaultCalculationMethod: 'ideal_parts', isActive: true },
    { ...base, id: 'ft-5', code: 'ELEVATOR', name: 'Асансьор', description: 'Поддръжка на асансьора', category: 'monthly', defaultCalculationMethod: 'per_person', isActive: true },
  ]
  const noRates: FeeRates = { fixedAmount: 0, amountPerPerson: 0, amountPerIdealPart: 0, amountPerSqm: 0 }
  const feeRules: AppState['feeRules'] = [
    { ...base, ...noRates, id: 'fr-1', buildingId: 'bld-1', feeTypeId: 'ft-1', calculationMethod: 'ideal_parts', amountPerIdealPart: 500, isActive: true },
    { ...base, ...noRates, id: 'fr-2', buildingId: 'bld-1', feeTypeId: 'ft-2', calculationMethod: 'ideal_parts', amountPerIdealPart: 150, isActive: true },
    { ...base, ...noRates, id: 'fr-3', buildingId: 'bld-1', feeTypeId: 'ft-3', calculationMethod: 'fixed', fixedAmount: 300, isActive: true },
    { ...base, ...noRates, id: 'fr-4', buildingId: 'bld-1', feeTypeId: 'ft-5', calculationMethod: 'per_person', amountPerPerson: 250, isActive: true },
  ]

  // ─── Accounts and funds ────────────────────────────────────────────────────
  const cashAccounts: AppState['cashAccounts'] = [
    { ...base, id: 'acc-1', buildingId: 'bld-1', name: 'Каса в брой', type: 'cash', initialBalance: 50000, isActive: true },
    { ...base, id: 'acc-2', buildingId: 'bld-1', name: 'Банкова сметка', type: 'bank', iban: 'BG80BNBG96611020345678', bankName: 'Примерна банка', initialBalance: 320000, isActive: true },
    { ...base, id: 'acc-3', buildingId: 'bld-1', name: 'Фонд „Ремонт и обновяване“', type: 'repair_fund', initialBalance: 410000, isActive: true },
  ]
  const nextYear = now.getFullYear() + 1
  const targetFunds: AppState['targetFunds'] = [
    { ...base, id: 'tf-1', buildingId: 'bld-1', name: 'Ремонт на покрива', description: 'Нова хидроизолация и отводняване', targetAmount: 1500000, initialAmount: 280000, targetDate: `${nextYear}-09-30`, isActive: true, cashAccountId: 'acc-3' },
    { ...base, id: 'tf-2', buildingId: 'bld-1', name: 'Модернизация на асансьорите', description: 'Нови кабини и управление', targetAmount: 900000, initialAmount: 130000, targetDate: `${nextYear + 1}-06-30`, isActive: true, cashAccountId: 'acc-3' },
  ]

  // ─── Charges, payments and expenses for the last months ────────────────────
  const assessments: Assessment[] = []
  const assessmentItems: AssessmentItem[] = []
  const payments: Payment[] = []
  const transactions: Transaction[] = []
  const expenses: Expense[] = []
  const periods = lastPeriods(MONTHS)
  const dayOf = (period: string, day: number) => `${period}-${String(day).padStart(2, '0')}`
  const at = (day: string) => ({ createdAt: `${day}T10:00:00.000Z`, updatedAt: `${day}T10:00:00.000Z` })

  const suppliers: AppState['suppliers'] = [
    { ...base, id: 'sup-1', name: 'Примерен ток ЕАД', vatNumber: 'BG111111111', phone: '+359 00 000 0021' },
    { ...base, id: 'sup-2', name: 'Примерна вода ООД', vatNumber: 'BG222222222', phone: '+359 00 000 0022' },
    { ...base, id: 'sup-3', name: 'Примерно почистване ООД', vatNumber: 'BG333333333', phone: '+359 00 000 0023', contactPerson: 'Галя Янева' },
    { ...base, id: 'sup-4', name: 'Примерни асансьори ЕООД', vatNumber: 'BG444444444', phone: '+359 00 000 0024' },
    { ...base, id: 'sup-5', name: 'Примерно управление ЕООД', vatNumber: 'BG555555555', phone: '+359 00 000 0025' },
    { ...base, id: 'sup-6', name: 'Примерен ремонт АД', vatNumber: 'BG666666666', phone: '+359 00 000 0026', contactPerson: 'Александър Ников' },
  ]
  // [supplier, category, description, net amounts per building in cents, day]
  const monthlyCosts: [string, ExpenseCategory, string, Record<string, number>, number][] = [
    ['sup-5', 'management', 'Управление на етажната собственост', { 'bld-1': 15000 }, 5],
    ['sup-3', 'cleaning', 'Почистване на общите части', { 'bld-1': 10000 }, 8],
    ['sup-4', 'elevator', 'Абонаментна поддръжка на асансьор', { 'bld-1': 8000 }, 12],
    ['sup-1', 'utility', 'Електричество за общите части', { 'bld-1': 7000 }, 15],
    ['sup-2', 'utility', 'Вода за общите части', { 'bld-1': 2000 }, 18],
  ]

  const recurringExpenses: AppState['recurringExpenses'] = monthlyCosts.map(([supplierId, category, description, amounts, day], index) => ({
    ...base, id: `rec-${index + 1}`, buildingId: 'bld-1', supplierId, cashAccountId: 'acc-2', category, description,
    amount: amounts['bld-1']!, vatAmount: Math.round(amounts['bld-1']! * 0.2), dueDay: day, nextPeriod: nextPeriod(periods.at(-1)!),
  }))

  const addExpense = (data: Pick<Expense, 'buildingId' | 'supplierId' | 'category' | 'description' | 'amount' | 'date' | 'recurringId'>) => {
    const vatAmount = Math.round(data.amount * 0.2)
    const isPaid = data.date <= today()
    const number = `РЗ-${String(expenses.length + 1).padStart(5, '0')}`
    const expense: Expense = {
      ...data, ...at(isPaid ? data.date : today()), id: `exp-${expenses.length + 1}`, number, vatAmount, totalAmount: data.amount + vatAmount,
      cashAccountId: 'acc-2', invoiceNumber: String(1000200 + expenses.length * 7),
      dueDate: data.date, date: isPaid ? data.date : today(), status: isPaid ? 'paid' : 'pending', paidAt: isPaid ? data.date : undefined,
    }
    expenses.push(expense)
    if (isPaid) transactions.push({
      ...at(data.date), id: `txn-${expense.id}`, cashAccountId: expense.cashAccountId, buildingId: data.buildingId, type: 'expense',
      amount: expense.totalAmount, date: data.date, description: `${number}: ${data.description}`, expenseId: expense.id,
    })
  }

  periods.forEach((period, monthIndex) => {
    const age = MONTHS - 1 - monthIndex
    const dueDate = endOfPeriod(period)
    const issued = at(dayOf(period, 1))

    for (const rule of feeRules.filter((r) => r.id !== 'fr-4')) {
      const id = `asm-${rule.id}-${period}`
      assessments.push({
        ...issued, id, buildingId: rule.buildingId, feeTypeId: rule.feeTypeId, period, dueDate, status: 'published',
        formula: describeRates(rule.calculationMethod, rule),
      })
      for (const apartment of apartments.filter((a) => a.buildingId === rule.buildingId)) {
        assessmentItems.push({
          ...issued, id: `${id}-${apartment.id}`, assessmentId: id, apartmentId: apartment.id,
          amount: rule.calculationMethod === 'fixed' ? rule.fixedAmount : Math.round(rule.amountPerIdealPart * (apartment.idealParts ?? 0)),
        })
      }
    }

    apartments.forEach((apartment, i) => {
      const paymentDate = dayOf(period, 3 + (i % 22))
      const owesForMonths = i % 8 === 5 && age < 3
      const notYetPaid = age === 0 && i % 3 !== 1
      if (owesForMonths || notYetPaid || paymentDate > today()) return

      const charges = assessmentItems.filter((c) => c.apartmentId === apartment.id && c.assessmentId.endsWith(period))
      const total = sum(charges, (c) => c.amount)
      const isPartial = i % 10 === 7 && age === 1
      // Rounded up now and then, which leaves the apartment with credit
      const amount = isPartial ? Math.round(total / 2) : i === 4 && age === 1 ? total + 1000 : total
      let left = amount
      const allocations: PaymentAllocation[] = []
      for (const charge of charges) {
        const part = Math.min(left, charge.amount)
        if (part > 0) allocations.push({ assessmentItemId: charge.id, amount: part })
        left -= part
      }
      const inCash = i % 4 === 1
      const cashAccountId = inCash ? 'acc-1' : 'acc-2'
      const id = `pay-${payments.length + 1}`
      const number = `ПЛ-${String(payments.length + 1).padStart(5, '0')}`
      const owner = owners[i % owners.length]!
      payments.push({
        ...at(paymentDate), id, number, buildingId: apartment.buildingId, apartmentId: apartment.id,
        payerName: owner.companyName ?? `${owner.firstName} ${owner.lastName}`, amount, paymentDate, paymentMethod: inCash ? 'cash' : 'bank_transfer',
        status: 'completed', allocations, cashAccountId, receivedBy: 'Десислава Илиева',
      })
      transactions.push({
        ...at(paymentDate), id: `txn-${id}`, cashAccountId, buildingId: apartment.buildingId, type: 'income', amount, date: paymentDate,
        description: `Плащане ${number}, ап. ${apartment.number}`, paymentId: id,
      })
    })

    for (const buildingId of ['bld-1']) {
      for (const [index, [supplierId, category, description, amounts, day]] of monthlyCosts.entries()) {
        // Bills change a little from month to month
        const variation = category === 'utility' ? ((monthIndex * 37) % 9) * 100 : 0
        addExpense({ buildingId, supplierId, category, description, amount: amounts[buildingId]! + variation, date: dayOf(period, day), recurringId: `rec-${index + 1}` })
      }
      const date = dayOf(period, 20)
      if (date > today()) continue
      const [from, to, fund, toName, fromName] = ['acc-2', 'acc-3', 'tf-1', 'Фонд „Ремонт и обновяване“', 'Банкова сметка']
      const shared = { ...at(date), buildingId, amount: 14000, date, transferId: `trf-${buildingId}-${period}` }
      transactions.push(
        { ...shared, id: `${shared.transferId}-out`, cashAccountId: from, type: 'transfer_out', description: `Прехвърляне към ${toName}` },
        { ...shared, id: `${shared.transferId}-in`, cashAccountId: to, type: 'transfer_in', description: `Прехвърляне от ${fromName}`, targetFundId: fund },
      )
    }
  })
  addExpense({ buildingId: 'bld-1', supplierId: 'sup-6', category: 'repair', description: 'Ремонт на входната врата', amount: 28000, date: dayOf(periods[MONTHS - 3]!, 11) })

  // ─── Meetings ──────────────────────────────────────────────────────────────
  const vote = (id: string, title: string, majority: AgendaItem['majority'] = 'half_represented'): AgendaItem => ({ id, title, type: 'vote', majority })
  const pastDate = daysFromNow(-100, 18, 30)
  const attendance = apartments.slice(0, 24).map((a, i) => ({ apartmentId: a.id, idealParts: a.idealParts ?? 0, proxyName: i === 6 ? 'Весела Христова' : undefined }))
  const meetings: AppState['meetings'] = [
    {
      ...stamp(-125), id: 'mtg-1', buildingId: 'bld-1', title: `Редовно общо събрание ${pastDate.getFullYear()}`, description: 'Годишен отчет и бюджет.',
      meetingType: 'ordinary', status: 'completed', scheduledAt: pastDate.toISOString(), location: 'Фоайето', quorumRule: { type: 'two_thirds' },
      agendaItems: [
        { id: 'agi-1', title: 'Отчет за дейността през изминалата година', type: 'info', majority: 'half_represented' },
        vote('agi-2', 'Приемане на годишния бюджет'), vote('agi-3', 'Монтиране на видеонаблюдение', 'half_total'),
      ],
      attendance,
      decisions: [
        { id: 'dec-1', agendaItemId: 'agi-2', title: 'Приемане на годишния бюджет', passed: true, status: 'completed' },
        { id: 'dec-2', agendaItemId: 'agi-3', title: 'Монтиране на видеонаблюдение', passed: true, status: 'pending' },
      ],
      completedAt: pastDate.toISOString(),
    },
    {
      ...stamp(-5), id: 'mtg-2', buildingId: 'bld-1', title: 'Извънредно събрание: ремонт на покрива', description: 'Избор на изпълнител и начин на финансиране.',
      meetingType: 'extraordinary', status: 'published', scheduledAt: isoDays(12, 18), location: 'Фоайето', quorumRule: { type: 'two_thirds' },
      agendaItems: [
        { id: 'agi-4', title: 'Представяне на получените оферти', type: 'info', majority: 'half_represented' },
        vote('agi-5', 'Избор на „Би Билд“ АД за изпълнител', 'half_total'), vote('agi-6', 'Извънредна вноска, разпределена по идеални части', 'two_thirds_total'),
      ],
      attendance: [], decisions: [],
    },
  ]
  const votes: Vote[] = attendance.flatMap(({ apartmentId, idealParts }, i) => {
    const choices: [string, VoteChoice][] = [['agi-2', i % 11 === 5 ? 'abstain' : 'for'], ['agi-3', i % 6 === 2 ? 'against' : 'for']]
    return choices.map(([agendaItemId, choice]) => ({
      ...stamp(-100), id: `vote-${agendaItemId}-${apartmentId}`, meetingId: 'mtg-1', agendaItemId, apartmentId, idealParts, choice, castBy: 'Виктория Маринова',
    }))
  })

  // ─── Communication ─────────────────────────────────────────────────────────
  const manager = 'Виктория Маринова'
  const waterDate = toDateString(daysFromNow(4)).split('-').reverse().join('.')
  const announcements: AppState['announcements'] = [
    { ...stamp(-1), id: 'ann-1', buildingId: 'bld-1', title: 'Планирано спиране на водата', content: `На ${waterDate} г. от 09:00 до 14:00 ч. водата ще бъде спряна заради ремонт на магистралния водопровод.`, type: 'warning', authorName: manager, targetRoles: [], isPinned: true, publishAt: isoDays(-1), expiresAt: isoDays(5), readBy: ['usr-manager'] },
    { ...stamp(-5), id: 'ann-2', buildingId: 'bld-1', title: 'Покана: Извънредно събрание за ремонт на покрива', content: 'Каним ви на общо събрание.\nМясто: Фоайето\n\nВ „Гласувания“ можете да гласувате и онлайн.', type: 'meeting', authorName: manager, targetRoles: ['owner', 'board_member'], isPinned: true, publishAt: isoDays(-5), expiresAt: isoDays(12, 18), readBy: ['usr-manager'] },
    { ...stamp(-9), id: 'ann-3', buildingId: 'bld-1', title: 'Нов график за почистване', content: 'Стълбището се почиства всеки вторник и петък преди обяд.', type: 'info', authorName: manager, targetRoles: [], isPinned: false, publishAt: isoDays(-9), readBy: ['usr-manager', 'usr-owner'] },
  ]
  const complaints: AppState['complaints'] = [
    { ...stamp(-6), id: 'cmp-1', buildingId: 'bld-1', apartmentId: 'apt-1', reporterId: 'usr-owner', reporterName: 'Иван Петров', title: 'Шум от ремонт след 22:00 ч.', description: 'Вече три вечери се работи с перфоратор след 22:00 ч. на втория етаж.', category: 'noise', priority: 'high', status: 'in_progress' },
    { ...stamp(-2), id: 'cmp-2', buildingId: 'bld-1', apartmentId: 'apt-11', reporterId: 'usr-resident', reporterName: 'Стефан Дименов', title: 'Осветлението на етаж 6 не работи', description: 'Лампата пред асансьора не свети от понеделник.', category: 'maintenance', priority: 'medium', status: 'open' },
    { ...stamp(-20), id: 'cmp-3', buildingId: 'bld-1', apartmentId: 'apt-11', reporterId: 'usr-resident', reporterName: 'Стефан Дименов', title: 'Непочистено стълбище', description: 'Третият етаж не е почистван повече от седмица.', category: 'cleanliness', priority: 'medium', status: 'resolved', resolution: 'Фирмата беше предупредена и етажът е почистен.', resolvedAt: isoDays(-18) },
  ]
  const document = (id: string, days: number, data: Pick<AppState['documents'][number], 'buildingId' | 'title' | 'description' | 'category' | 'accessLevel' | 'fileName'>, text: string) => ({
    ...stamp(days), ...data, id, uploadedBy: manager, fileSize: new TextEncoder().encode(text).length,
    content: `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`,
  })
  const documents: AppState['documents'] = [
    document('doc-1', -200, { buildingId: 'bld-1', title: 'Правилник за вътрешния ред', description: 'Приет от общото събрание', category: 'legal', accessLevel: 'public', fileName: 'pravilnik.txt' }, 'ПРАВИЛНИК ЗА ВЪТРЕШНИЯ РЕД\n\n1. Часовете за почивка са от 14:00 до 16:00 и от 22:00 до 08:00 ч.\n2. Общите части се пазят чисти.\n'),
    document('doc-2', -180, { buildingId: 'bld-1', title: 'Договор за управление', description: 'Примерно управление ЕООД', category: 'contract', accessLevel: 'board', fileName: 'dogovor-upravlenie.txt' }, 'ДОГОВОР ЗА УПРАВЛЕНИЕ\n\nПримерен документ за демонстрация.\n'),
    document('doc-3', -60, { buildingId: 'bld-1', title: 'Застрахователна полица на сградата', description: 'Валидна една година', category: 'contract', accessLevel: 'owners', fileName: 'polica.txt' }, 'ЗАСТРАХОВАТЕЛНА ПОЛИЦА\n\nПримерен документ за демонстрация.\n'),
  ]

  const auditLogs: AppState['auditLogs'] = [
    { ...stamp(-5), id: 'aud-1', userId: 'usr-manager', userName: manager, userRole: 'property_manager', action: 'create', entityType: 'meetings', entityId: 'mtg-2', entityName: 'Извънредно събрание: ремонт на покрива', buildingId: 'bld-1' },
    { ...stamp(-1), id: 'aud-2', userId: 'usr-manager', userName: manager, userRole: 'property_manager', action: 'create', entityType: 'announcements', entityId: 'ann-1', entityName: 'Планирано спиране на водата', buildingId: 'bld-1' },
  ]

  return {
    users, buildings, apartments, owners, ownerships, residents, feeTypes, feeRules, assessments, assessmentItems, payments,
    cashAccounts, transactions, expenses, recurringExpenses, suppliers, targetFunds, meetings, votes, announcements, complaints, documents, auditLogs,
  }
}
