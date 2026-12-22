# Smart Vhod - Implementation Plan

## Project Overview
Building a Bulgarian condominium management platform (Smart Vhod) as a functional frontend prototype hosted on GitHub Pages with localStorage persistence.

## Phase 0 - Inspection & Planning ✅ COMPLETED
- [x] Read and analyze SRS PDF (37 pages)
- [x] Identify all major requirements
- [x] Identify conflicts with GitHub Pages limitations
- [x] Create IMPLEMENTATION_PLAN.md
- [x] Create OPEN_QUESTIONS.md
- [x] Establish project architecture

## Phase 1 - Foundation (Week 1-2)
### 1.1 Project Setup
- [ ] Initialize Vite + React + TypeScript project
- [ ] Configure Tailwind CSS
- [ ] Install and configure shadcn/ui components
- [ ] Set up React Router with HashRouter (for GitHub Pages)
- [ ] Configure ESLint, Prettier, TypeScript strict mode
- [ ] Set up project structure per specifications

### 1.2 Core Infrastructure
- [ ] Create centralized data management layer (localStorage service)
- [ ] Implement demo authentication system with 7 roles
- [ ] Create role-based navigation/permissions system
- [ ] Build application layout (Sidebar, TopBar, Breadcrumbs)
- [ ] Implement Bulgarian locale (bg-BG) and EUR currency formatting
- [ ] Create sample data for all entities
- [ ] Add data persistence with reset functionality

### 1.3 UI Foundation
- [ ] Design system: colors, typography, spacing, shadows
- [ ] Create reusable components (Button, Input, Select, Table, Card, Dialog, Toast, etc.)
- [ ] Implement responsive sidebar navigation
- [ ] Create page layout components
- [ ] Add loading states, empty states, confirmation dialogs

## Phase 2 - Core Property Management (Week 2-3)
### 2.1 Dashboard
- [ ] Building overview cards
- [ ] Financial summary widgets
- [ ] Recent transactions table
- [ ] Upcoming meetings
- [ ] Recent announcements
- [ ] Charts (income/expenses, collection rate)
- [ ] Quick actions

### 2.2 Building Management
- [ ] Building list with CRUD
- [ ] Building details view
- [ ] Entrance management
- [ ] Common areas management

### 2.3 Apartment Management
- [ ] Apartment list with search/filter/pagination
- [ ] Apartment CRUD operations
- [ ] Apartment detail view with tabs (Info, Owners, Residents, Finance, Documents, History)
- [ ] Floor/area/ideal parts management

### 2.4 Owners Management
- [ ] Owner list with CRUD
- [ ] Owner detail view
- [ ] Ownership history
- [ ] Multi-ownership support

### 2.5 Residents Management
- [ ] Resident list with CRUD
- [ ] Resident detail view
- [ ] Residency history
- [ ] Move in/out tracking

## Phase 3 - Financial Management (Week 3-4)
### 3.1 Fee Types & Rules
- [ ] Fee type configuration
- [ ] Calculation methods (fixed, per person, ideal parts, area)
- [ ] Fee rules management

### 3.2 Assessments (Начисления)
- [ ] Monthly fee generation
- [ ] Extraordinary assessments
- [ ] Assessment list with filters
- [ ] Assessment detail view
- [ ] Duplicate prevention

### 3.3 Payments
- [ ] Payment registration (cash, bank, online)
- [ ] Payment allocation (auto/manual)
- [ ] Partial payments, advances, overpayments
- [ ] Payment history with filters
- [ ] Receipt generation
- [ ] Payment correction/storno

### 3.4 Cash Accounts & Funds
- [ ] Cash account management (cash, bank, maintenance, repair fund, target funds)
- [ ] Transaction recording
- [ ] Transfers between accounts
- [ ] Cash audit/reconciliation

### 3.5 Expenses & Suppliers
- [ ] Expense registration
- [ ] Supplier management
- [ ] Recurring bills
- [ ] Invoice attachment

### 3.6 Financial Reports
- [ ] Monthly/Annual reports
- [ ] Income/Expense summaries
- [ ] Outstanding debts report
- [ ] Collection statistics
- [ ] Cash flow reports
- [ ] Target fund reports
- [ ] Export to PDF/Excel

## Phase 4 - Administration & Communication (Week 4-5)
### 4.1 General Meetings
- [ ] Meeting creation with agenda
- [ ] Invitation generation
- [ ] Attendance registration
- [ ] Proxy management
- [ ] Quorum calculation (configurable rules)
- [ ] Voting management
- [ ] Results calculation
- [ ] Protocol generation
- [ ] Decision tracking

### 4.2 Communication
- [ ] Announcements/Notifications
- [ ] Complaints/Repair requests
- [ ] Status tracking
- [ ] Internal messaging

### 4.3 Document Archive
- [ ] Document upload/organization
- [ ] Categories
- [ ] Access control
- [ ] Search and download

### 4.4 Audit History
- [ ] Action logging
- [ ] Search and filter
- [ ] Display changes

## Phase 5 - Final Polish (Week 5-6)
### 5.1 Testing & Verification
- [ ] Test every interactive element
- [ ] Verify financial calculations
- [ ] Test role-based access
- [ ] Test responsive design
- [ ] Verify data persistence
- [ ] Check console errors

### 5.2 Performance & Build
- [ ] Optimize bundle size
- [ ] Configure production build
- [ ] Set up GitHub Actions deployment
- [ ] Configure Vite base path
- [ ] Test GitHub Pages deployment

### 5.3 Documentation
- [ ] README with deployment instructions
- [ ] Demo accounts documentation
- [ ] Known limitations

## Technical Decisions

### Architecture
- **State Management**: React Context + useReducer for global state, localStorage service for persistence
- **Routing**: React Router v6 with HashRouter (GitHub Pages compatible)
- **Forms**: React Hook Form + Zod validation
- **Charts**: Recharts
- **Icons**: Lucide React
- **Date/Time**: date-fns with bg-BG locale
- **Currency**: Integer minor units (cents) for all calculations

### Data Layer
- Centralized `DataService` class managing all localStorage operations
- In-memory cache with localStorage sync
- Event-based updates for UI reactivity
- Sample data initialization on first load
- Reset function to restore original data

### Authentication
- Simulated auth with demo accounts
- Role-based UI rendering (not secure, prototype only)
- Session persisted in localStorage

### Financial Calculations
- All amounts stored as integers (cents)
- Division with proper rounding per SRS rules
- Allocation logic: FIFO (oldest first) for auto, manual for specific
- Balance computed from transactions, not stored

## File Structure
```
src/
├── components/
│   ├── ui/              # shadcn/ui base components
│   ├── layout/          # Sidebar, TopBar, Breadcrumbs, PageLayout
│   ├── common/          # Reusable: Table, Card, Modal, Toast, etc.
│   └── charts/          # Chart components
├── pages/
│   ├── auth/            # Login, DemoAccounts
│   ├── dashboard/       # Dashboard
│   ├── buildings/       # Building management
│   ├── apartments/      # Apartment management
│   ├── owners/          # Owners management
│   ├── residents/       # Residents management
│   ├── finance/
│   │   ├── fees/        # Fee types, rules
│   │   ├── assessments/ # Assessments
│   │   ├── payments/    # Payments
│   │   ├── accounts/    # Cash accounts, funds
│   │   ├── expenses/    # Expenses, suppliers
│   │   └── reports/     # Financial reports
│   ├── meetings/        # General meetings
│   ├── communication/   # Announcements, complaints
│   ├── documents/       # Document archive
│   ├── audit/           # Audit history
│   └── settings/        # Settings
├── layouts/
│   └── MainLayout.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useData.ts
│   ├── usePermissions.ts
│   └── useLocalStorage.ts
├── lib/
│   ├── data-service.ts  # Centralized data management
│   ├── auth-service.ts  # Auth simulation
│   ├── sample-data.ts   # Initial demo data
│   ├── calculations.ts  # Financial calculations
│   ├── formatters.ts    # BG locale, currency, dates
│   ├── validators.ts    # Zod schemas
│   └── utils.ts
├── types/
│   ├── entities.ts      # Core entity types
│   ├── auth.ts          # Auth types
│   ├── finance.ts       # Financial types
│   └── ui.ts            # UI types
├── context/
│   ├── AuthContext.tsx
│   ├── DataContext.tsx
│   └── UIContext.tsx
├── styles/
│   └── globals.css
├── App.tsx
├── main.tsx
└── routes.tsx
```

## GitHub Pages Deployment
- Vite config: `base: '/SmartVhod/'` (repository name)
- HashRouter for client-side routing
- GitHub Actions workflow for build + deploy
- 404.html redirect for SPA routing

## Demo Accounts
| Role | Email | Password | Access |
|------|-------|----------|--------|
| System Admin | admin@smartvhod.bg | demo123 | All buildings, system settings |
| Property Manager | manager@smartvhod.bg | demo123 | Assigned buildings, full management |
| Cashier | cashier@smartvhod.bg | demo123 | Financial operations only |
| Board Member | board@smartvhod.bg | demo123 | Reports, meetings, decisions |
| Owner | owner@smartvhod.bg | demo123 | Own apartments, payments, meetings |
| Resident | resident@smartvhod.bg | demo123 | Own unit info, complaints |
| Auditor | auditor@smartvhod.bg | demo123 | Read-only financial access |

## Success Criteria
- All pages load without errors
- All interactive elements work
- Financial calculations match SRS test cases
- Data persists across refreshes
- Role-based navigation works
- Responsive on mobile/tablet/desktop
- Deploys successfully to GitHub Pages
- Professional appearance matching Linear/Stripe/Vercel quality