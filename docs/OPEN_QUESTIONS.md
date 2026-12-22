# Smart Vhod - Open Questions & Decisions

## Resolved Decisions

### 1. PDF Text Extraction Method
**Question**: How to extract text from the SRS PDF?
**Decision**: Used `pdfjs-dist/legacy/build/pdf.mjs` with `Uint8Array` - successfully extracted all 37 pages.

### 2. Routing Strategy for GitHub Pages
**Question**: BrowserRouter vs HashRouter?
**Decision**: HashRouter - required for GitHub Pages SPA hosting without server-side routing support.

### 3. State Management
**Question**: Redux/Zustand vs React Context?
**Decision**: React Context + useReducer - sufficient for prototype, no extra dependencies.

### 4. Data Persistence
**Question**: localStorage vs IndexedDB?
**Decision**: localStorage - simpler, sufficient for demo data volumes.

### 5. Financial Precision
**Question**: Float vs Integer minor units?
**Decision**: Integer minor units (cents) - required by SRS to avoid floating-point errors.

### 6. Component Library
**Question**: shadcn/ui vs raw Tailwind vs MUI?
**Decision**: shadcn/ui - modern, customizable, matches Linear/Stripe quality target.

## Open Questions Requiring Clarification

### 1. Sample Data Scope
**Question**: How much demo data should be created?
- Minimal: 2 buildings, ~10 apartments, ~20 owners/residents
- Realistic: 5 buildings, 50+ apartments, 100+ people, 12 months of financial history
**Recommendation**: Realistic dataset for meaningful demo, but keep it loadable.

### 2. Chart Requirements
**Question**: Which specific charts are needed on Dashboard?
- Income vs Expenses (bar/line)
- Collection rate over time (line)
- Fee breakdown (pie/donut)
- Outstanding debts aging (bar)
- Cash flow (area)
**Decision Needed**: Confirm priority charts for MVP.

### 3. Meeting Voting Rules
**Question**: SRS mentions "configurable quorum rules" - what configurations needed?
- Simple majority (50%+1)
- Two-thirds majority (66.67%)
- Absolute majority of all owners
- Custom percentage per building
**Decision Needed**: Define quorum rule options.

### 4. Payment Allocation Rules
**Question**: SRS says "configurable allocation rules" - what options?
- FIFO (oldest debt first) - DEFAULT
- Proportional to debt amounts
- By fee type priority
- Manual only
**Decision Needed**: Define allocation strategies to implement.

### 5. Document Categories
**Question**: What document categories for Archive?
- Protocols
- Contracts
- Invoices
- Acts/Reports
- Correspondence
- Legal documents
- Technical documentation
- Other
**Decision Needed**: Finalize category list.

### 6. Notification Channels
**Question**: What notification types to simulate?
- In-app only (current plan)
- Email simulation
- SMS simulation
- Push notification simulation
**Decision Needed**: Scope of notification system.

### 7. Audit Log Granularity
**Question**: What actions to log?
- All CRUD operations
- Financial transactions only
- Permission changes
- Login/logout
- Report generation
**Decision Needed**: Define audit event types.

### 8. Currency Display
**Question**: EUR display format for Bulgaria?
- 1 234,56 € (space separator, comma decimal)
- 1,234.56 € (comma separator, dot decimal)
- 1234.56 лв (BGN)
**Decision**: EUR with BG locale: `1 234,56 €` (Intl.NumberFormat('bg-BG', {style:'currency', currency:'EUR'}))

### 9. Date Format
**Question**: Date format for bg-BG?
- DD.MM.YYYY (e.g., 31.12.2024)
- D MMM YYYY (e.g., 31 дек 2024)
**Decision**: DD.MM.YYYY for inputs, D MMM YYYY for display.

### 10. Export Formats
**Question**: Which export formats for reports?
- PDF (required for protocols)
- Excel/CSV (required for financial reports)
- Both
**Decision**: Both - PDF for official documents, CSV for data analysis.

## Technical Clarifications Needed

### 1. GitHub Repository Name
**Question**: What is the exact GitHub repository name?
- Needed for Vite `base` config
- Current assumption: "SmartVhod"
**Action**: Confirm repo name before deployment config.

### 2. Build Output Directory
**Question**: `dist` vs `build`?
**Decision**: `dist` (Vite default)

### 3. TypeScript Strictness
**Question**: How strict?
- `strict: true` (recommended)
- Additional: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`
**Decision**: Maximum strictness for prototype quality.

### 4. ESLint Rules
**Question**: Any custom rules beyond recommended?
- `react-refresh/only-export-components`
- `@typescript-eslint/no-unused-vars` with argsIgnorePattern
**Decision**: Standard recommended + TypeScript recommended.

## UI/UX Decisions Pending

### 1. Color Scheme
**Question**: Brand colors?
- SRS says "modern SaaS aesthetic (Linear, Stripe, Vercel)"
- Need primary, secondary, accent, semantic colors
**Decision Needed**: Define color palette or use shadcn defaults with custom primary.

### 2. Dark Mode
**Question**: Support dark mode?
- SRS doesn't specify
- Adds complexity but improves "premium" feel
**Decision**: Implement dark mode toggle (stored in localStorage).

### 3. Sidebar Collapse
**Question**: Collapsible sidebar?
- Icon-only mode for more screen space
- SRS shows expanded sidebar
**Decision**: Implement collapsible with icon-only mode.

### 4. Table Density
**Question**: Row density options?
- Compact / Normal / Comfortable
- SRS doesn't specify
**Decision**: Normal density, add compact option for power users.

### 5. Loading States
**Question**: Skeleton screens vs Spinners?
- Skeleton for lists/tables
- Spinner for actions
**Decision**: Both - skeleton for initial loads, spinner for actions.

## Financial Calculation Edge Cases

### 1. Ideal Parts Precision
**Question**: How many decimal places for ideal parts?
- SRS: "десетични дроби" (decimal fractions)
- Typical: 4-6 decimal places
**Decision**: 6 decimal places, stored as integer (parts × 1,000,000)

### 2. Rounding Rules for Splits
**Question**: When splitting fees by ideal parts, how to handle rounding differences?
- SRS: "останалият остатък се прибавя към последната дялба" (remainder to last share)
- Or distribute to largest shares
**Decision**: Remainder to last share (standard Bulgarian practice).

### 3. Advance Payment Handling
**Question**: How to display advances/overpayments?
- Separate line item
- Negative balance
- Credit balance indicator
**Decision**: Show as "Credit Balance" with positive amount, applied automatically to next assessment.

### 4. Storno/Correction Workflow
**Question**: Payment correction vs full reversal?
- Storno: full reversal with audit trail
- Correction: modify amount with reason
**Decision**: Both - storno for errors, correction for amount changes.

## Access Control Details

### 1. Building-Level Permissions
**Question**: Can Property Manager see only assigned buildings?
- SRS: "Управляващ на имоти - пълно управление на назначените сгради"
**Decision**: Yes, filter all data by assigned buildings.

### 2. Cashier Restrictions
**Question**: What exactly can Cashier NOT do?
- Cannot create fee types
- Cannot manage buildings/apartments/owners
- Cannot generate reports (only record payments)
**Decision**: Strict financial-only access.

### 3. Owner/Resident Portal
**Question**: What can Owner see vs Resident?
- Owner: All owned apartments, payments, meetings, votes
- Resident: Only current residence info, complaints, announcements
**Decision**: Implement per SRS permission matrix.

## Data Relationships Clarification

### 1. Apartment-Owner History
**Question**: Full ownership history with dates?
- SRS: "Собственици - История на собствеността"
- Need: from_date, to_date, acquisition_type
**Decision**: Implement full history with transfer tracking.

### 2. Resident-Apartment Link
**Question**: Can resident live in multiple apartments?
- SRS: "Наемници/ползватели - История на настаняване"
- Typical: One active residence at a time
**Decision**: One active, history of previous.

### 3. Fee Rules per Building
**Question**: Are fee rules global or per-building?
- SRS: "Такси и правила - Настройка на видове такси и правила за изчисление"
- Implied: Global definitions, per-building activation/configuration
**Decision**: Global fee types, per-building rules with overrides.

## Meeting Workflow Details

### 1. Meeting States
**Question**: What meeting statuses?
- Draft
- Published/Invited
- In Progress
- Completed
- Cancelled
**Decision**: All five states with appropriate transitions.

### 2. Proxy Voting
**Question**: How to handle proxy votes?
- SRS: "Прокси/пълномощния"
- Proxy holder can vote for represented owner
- Count toward quorum
**Decision**: Implement proxy assignment with voting rights transfer.

### 3. Protocol Generation
**Question**: Auto-generate or manual?
- SRS: "Генериране на протокол"
- Template-based with meeting data
**Decision**: Template-based auto-generation with manual edit option.

## Deferred to Post-MVP

These are explicitly out of scope for this prototype:
- [ ] Real authentication/backend
- [ ] Multi-language support (bg only)
- [ ] Email/SMS integrations
- [ ] File upload to cloud storage
- [ ] Real-time notifications
- [ ] Mobile app
- [ ] API for third-party integrations
- [ ] Advanced reporting builder
- [ ] Workflow automation
- [ ] Multi-currency support
- [ ] GDPR compliance features
- [ ] Audit log export/archival
- [ ] Data import from external systems

## Next Steps
1. Confirm repository name for GitHub Pages config
2. Finalize color palette decision
3. Confirm sample data scope
4. Begin Phase 1 implementation