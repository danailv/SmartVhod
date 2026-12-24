import { lazy, type ComponentType, type ReactNode } from 'react'
import { createHashRouter, isRouteErrorResponse, Link, Navigate, RouterProvider, useRouteError } from 'react-router-dom'
import { PageLayout } from './components/layout/PageLayout'
import { Button } from './components/ui/button'
import { useAuth, useUser } from './contexts/AuthContext'
import { canEdit, canView, homePath, type Section } from './lib/permissions'
import { Login } from './pages/Login'

const page = <Name extends string>(load: () => Promise<Record<Name, ComponentType>>, name: Name) =>
  lazy(() => load().then((module) => ({ default: module[name] })))

const Dashboard = page(() => import('./pages/Dashboard'), 'Dashboard')
const Buildings = page(() => import('./pages/Buildings'), 'Buildings')
const BuildingDetail = page(() => import('./pages/BuildingDetail'), 'BuildingDetail')
const BuildingForm = page(() => import('./pages/BuildingForm'), 'BuildingForm')
const Apartments = page(() => import('./pages/Apartments'), 'Apartments')
const ApartmentDetail = page(() => import('./pages/ApartmentDetail'), 'ApartmentDetail')
const ApartmentForm = page(() => import('./pages/ApartmentForm'), 'ApartmentForm')
const Owners = page(() => import('./pages/Owners'), 'Owners')
const OwnerDetail = page(() => import('./pages/OwnerDetail'), 'OwnerDetail')
const OwnerForm = page(() => import('./pages/OwnerForm'), 'OwnerForm')
const Residents = page(() => import('./pages/Residents'), 'Residents')
const ResidentForm = page(() => import('./pages/ResidentForm'), 'ResidentForm')
const Fees = page(() => import('./pages/Fees'), 'Fees')
const FeeForm = page(() => import('./pages/FeeForm'), 'FeeForm')
const Assessments = page(() => import('./pages/Assessments'), 'Assessments')
const AssessmentDetail = page(() => import('./pages/AssessmentDetail'), 'AssessmentDetail')
const AssessmentForm = page(() => import('./pages/AssessmentForm'), 'AssessmentForm')
const Payments = page(() => import('./pages/Payments'), 'Payments')
const PaymentDetail = page(() => import('./pages/PaymentDetail'), 'PaymentDetail')
const PaymentForm = page(() => import('./pages/PaymentForm'), 'PaymentForm')
const Expenses = page(() => import('./pages/Expenses'), 'Expenses')
const ExpenseDetail = page(() => import('./pages/ExpenseDetail'), 'ExpenseDetail')
const ExpenseForm = page(() => import('./pages/ExpenseForm'), 'ExpenseForm')
const Accounts = page(() => import('./pages/Accounts'), 'Accounts')
const Funds = page(() => import('./pages/Funds'), 'Funds')
const Meetings = page(() => import('./pages/Meetings'), 'Meetings')
const MeetingDetail = page(() => import('./pages/MeetingDetail'), 'MeetingDetail')
const MeetingForm = page(() => import('./pages/MeetingForm'), 'MeetingForm')
const Voting = page(() => import('./pages/Voting'), 'Voting')
const Announcements = page(() => import('./pages/Announcements'), 'Announcements')
const AnnouncementForm = page(() => import('./pages/AnnouncementForm'), 'AnnouncementForm')
const Complaints = page(() => import('./pages/Complaints'), 'Complaints')
const ComplaintForm = page(() => import('./pages/ComplaintForm'), 'ComplaintForm')
const Documents = page(() => import('./pages/Documents'), 'Documents')
const Reports = page(() => import('./pages/Reports'), 'Reports')
const Settings = page(() => import('./pages/Settings'), 'Settings')
const Users = page(() => import('./pages/Users'), 'Users')
const Audit = page(() => import('./pages/Audit'), 'Audit')
const MyApartment = page(() => import('./pages/MyApartment'), 'MyApartment')
const MyFees = page(() => import('./pages/MyFees'), 'MyFees')
const MyPayments = page(() => import('./pages/MyPayments'), 'MyPayments')
const Profile = page(() => import('./pages/Profile'), 'Profile')

function SignedIn({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

function Home() {
  return <Navigate to={homePath(useUser().role)} replace />
}

function Allowed({ section, edit, children }: { section: Section; edit?: boolean; children: ReactNode }) {
  const { role } = useUser()
  return (edit ? canEdit : canView)(role, section) ? children : <Message title="Нямате достъп до тази страница" text="Тя не е достъпна за вашата роля." />
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="text-sm text-muted-foreground">{text}</p>
      <Button asChild variant="outline"><Link to="/">Към началото</Link></Button>
    </div>
  )
}

function RouteError() {
  const error = useRouteError()
  console.error(error)
  if (isRouteErrorResponse(error) && error.status === 404) return <Message title="Страницата не е намерена" text="Адресът е грешен или страницата е преместена." />
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">Нещо се обърка</h1>
      <p className="text-sm text-muted-foreground">Презаредете страницата. Ако има нова версия, тя ще се зареди.</p>
      <Button onClick={() => window.location.reload()}>Презареди</Button>
    </div>
  )
}

const view = (path: string, section: Section, element: ReactNode) => ({ path, element: <Allowed section={section}>{element}</Allowed> })
const edit = (path: string, section: Section, element: ReactNode) => ({ path, element: <Allowed section={section} edit>{element}</Allowed> })

const router = createHashRouter([
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  {
    path: '/',
    element: <SignedIn><PageLayout /></SignedIn>,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Home /> },
      { path: 'profile', element: <Profile /> },
      view('dashboard', 'dashboard', <Dashboard />),
      view('my-apartment', 'myApartment', <MyApartment />),
      view('my-fees', 'myFees', <MyFees />),
      view('my-payments', 'myPayments', <MyPayments />),

      view('buildings', 'buildings', <Buildings />),
      edit('buildings/new', 'buildings', <BuildingForm />),
      view('buildings/:id', 'buildings', <BuildingDetail />),
      edit('buildings/:id/edit', 'buildings', <BuildingForm />),
      view('apartments', 'apartments', <Apartments />),
      edit('apartments/new', 'apartments', <ApartmentForm />),
      view('apartments/:id', 'apartments', <ApartmentDetail />),
      edit('apartments/:id/edit', 'apartments', <ApartmentForm />),
      view('owners', 'owners', <Owners />),
      edit('owners/new', 'owners', <OwnerForm />),
      view('owners/:id', 'owners', <OwnerDetail />),
      edit('owners/:id/edit', 'owners', <OwnerForm />),
      view('residents', 'residents', <Residents />),
      edit('residents/new', 'residents', <ResidentForm />),
      edit('residents/:id/edit', 'residents', <ResidentForm />),

      view('fees', 'fees', <Fees />),
      edit('fees/new', 'fees', <FeeForm />),
      edit('fees/:id/edit', 'fees', <FeeForm />),
      view('assessments', 'assessments', <Assessments />),
      edit('assessments/new', 'assessments', <AssessmentForm />),
      view('assessments/:id', 'assessments', <AssessmentDetail />),
      view('payments', 'payments', <Payments />),
      edit('payments/new', 'payments', <PaymentForm />),
      view('payments/:id', 'payments', <PaymentDetail />),
      view('expenses', 'expenses', <Expenses />),
      edit('expenses/new', 'expenses', <ExpenseForm />),
      view('expenses/:id', 'expenses', <ExpenseDetail />),
      edit('expenses/:id/edit', 'expenses', <ExpenseForm />),
      view('accounts', 'accounts', <Accounts />),
      view('funds', 'funds', <Funds />),
      view('reports', 'reports', <Reports />),

      view('meetings', 'meetings', <Meetings />),
      edit('meetings/new', 'meetings', <MeetingForm />),
      view('meetings/:id', 'meetings', <MeetingDetail />),
      edit('meetings/:id/edit', 'meetings', <MeetingForm />),
      view('voting', 'voting', <Voting />),
      view('announcements', 'announcements', <Announcements />),
      edit('announcements/new', 'announcements', <AnnouncementForm />),
      edit('announcements/:id/edit', 'announcements', <AnnouncementForm />),
      view('complaints', 'complaints', <Complaints />),
      view('complaints/new', 'complaints', <ComplaintForm />),
      view('documents', 'documents', <Documents />),

      view('users', 'users', <Users />),
      view('audit', 'audit', <Audit />),
      view('settings', 'settings', <Settings />),
      { path: '*', element: <Message title="Страницата не е намерена" text="Адресът е грешен или страницата е преместена." /> },
    ],
  },
])

export const AppRouter = () => <RouterProvider router={router} />
