import React from 'react'
import { createBrowserRouter, RouterProvider, Navigate, Outlet } from 'react-router-dom'
import { PageLayout, BlankLayout, AuthLayout } from './components/layout'
import { useAuth } from './contexts/AuthContext'

// Lazy load page components for code splitting
const Dashboard = React.lazy(() => import('./pages/Dashboard').then(m => ({ default: m.Dashboard })))
const Buildings = React.lazy(() => import('./pages/Buildings').then(m => ({ default: m.Buildings })))
const BuildingDetail = React.lazy(() => import('./pages/BuildingDetail').then(m => ({ default: m.BuildingDetail })))
const BuildingForm = React.lazy(() => import('./pages/BuildingForm').then(m => ({ default: m.BuildingForm })))
const Apartments = React.lazy(() => import('./pages/Apartments').then(m => ({ default: m.Apartments })))
const ApartmentForm = React.lazy(() => import('./pages/ApartmentForm').then(m => ({ default: m.ApartmentForm })))
const Owners = React.lazy(() => import('./pages/Owners').then(m => ({ default: m.Owners })))
const OwnerForm = React.lazy(() => import('./pages/OwnerForm').then(m => ({ default: m.OwnerForm })))
const Residents = React.lazy(() => import('./pages/Residents').then(m => ({ default: m.Residents })))
const ResidentForm = React.lazy(() => import('./pages/ResidentForm').then(m => ({ default: m.ResidentForm })))
const Fees = React.lazy(() => import('./pages/Fees').then(m => ({ default: m.Fees })))
const FeeForm = React.lazy(() => import('./pages/FeeForm').then(m => ({ default: m.FeeForm })))
const Assessments = React.lazy(() => import('./pages/Assessments').then(m => ({ default: m.Assessments })))
const AssessmentForm = React.lazy(() => import('./pages/AssessmentForm').then(m => ({ default: m.AssessmentForm })))
const Payments = React.lazy(() => import('./pages/Payments').then(m => ({ default: m.Payments })))
const PaymentForm = React.lazy(() => import('./pages/PaymentForm').then(m => ({ default: m.PaymentForm })))
const Expenses = React.lazy(() => import('./pages/Expenses').then(m => ({ default: m.Expenses })))
const ExpenseForm = React.lazy(() => import('./pages/ExpenseForm').then(m => ({ default: m.ExpenseForm })))
const Accounts = React.lazy(() => import('./pages/Accounts').then(m => ({ default: m.Accounts })))
const Funds = React.lazy(() => import('./pages/Funds').then(m => ({ default: m.Funds })))
const Meetings = React.lazy(() => import('./pages/Meetings').then(m => ({ default: m.Meetings })))
const MeetingForm = React.lazy(() => import('./pages/MeetingForm').then(m => ({ default: m.MeetingForm })))
const Voting = React.lazy(() => import('./pages/Voting').then(m => ({ default: m.Voting })))
const Announcements = React.lazy(() => import('./pages/Announcements').then(m => ({ default: m.Announcements })))
const AnnouncementForm = React.lazy(() => import('./pages/AnnouncementForm').then(m => ({ default: m.AnnouncementForm })))
const Complaints = React.lazy(() => import('./pages/Complaints').then(m => ({ default: m.Complaints })))
const Documents = React.lazy(() => import('./pages/Documents').then(m => ({ default: m.Documents })))
const Reports = React.lazy(() => import('./pages/Reports').then(m => ({ default: m.Reports })))
const Settings = React.lazy(() => import('./pages/Settings').then(m => ({ default: m.Settings })))
const Audit = React.lazy(() => import('./pages/Audit').then(m => ({ default: m.Audit })))
const Login = React.lazy(() => import('./pages/Login').then(m => ({ default: m.Login })))
const MyApartment = React.lazy(() => import('./pages/MyApartment').then(m => ({ default: m.MyApartment })))
const MyFees = React.lazy(() => import('./pages/MyFees').then(m => ({ default: m.MyFees })))
const MyPayments = React.lazy(() => import('./pages/MyPayments').then(m => ({ default: m.MyPayments })))

// Role-based route protection
function ProtectedRoute({ allowedRoles, children }: { allowedRoles?: string[]; children: React.ReactNode }) {
  const { user, role } = useAuth()

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

// Public route (redirect if already logged in)
function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()

  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

// Suspense wrapper for lazy components
function WithSuspense({ children }: { children: React.ReactNode }) {
  return (
    <React.Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" aria-label="Зареждане..." />
      </div>
    }>
      {children}
    </React.Suspense>
  )
}

// Layout wrappers
function MainLayout() {
  return (
    <PageLayout>
      <WithSuspense>
        <Outlet />
      </WithSuspense>
    </PageLayout>
  )
}

function AuthPageLayout() {
  return (
    <BlankLayout>
      <WithSuspense>
        <Outlet />
      </WithSuspense>
    </BlankLayout>
  )
}

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <AuthLayout>
        <AuthPageLayout />
      </AuthLayout>
    ),
    children: [
      { index: true, element: <Login /> },
    ],
  },
  {
    path: '/',
    element: <Navigate to="/dashboard" replace />,
  },
  {
    path: '/',
    element: <MainLayout />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      {
        path: 'dashboard',
        element: (
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        ),
      },
      // Buildings
      {
        path: 'buildings',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor']}>
            <Buildings />
          </ProtectedRoute>
        ),
      },
      {
        path: 'buildings/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <BuildingForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'buildings/:id',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor']}>
            <BuildingDetail />
          </ProtectedRoute>
        ),
      },
      {
        path: 'buildings/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <BuildingForm />
          </ProtectedRoute>
        ),
      },
      // Apartments
      {
        path: 'apartments',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <Apartments />
          </ProtectedRoute>
        ),
      },
      {
        path: 'apartments/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <ApartmentForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'apartments/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <ApartmentForm />
          </ProtectedRoute>
        ),
      },
      // Owners
      {
        path: 'owners',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <Owners />
          </ProtectedRoute>
        ),
      },
      {
        path: 'owners/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <OwnerForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'owners/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <OwnerForm />
          </ProtectedRoute>
        ),
      },
      // Residents
      {
        path: 'residents',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <Residents />
          </ProtectedRoute>
        ),
      },
      {
        path: 'residents/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <ResidentForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'residents/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <ResidentForm />
          </ProtectedRoute>
        ),
      },
      // Fees
      {
        path: 'fees',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier', 'board_member', 'auditor']}>
            <Fees />
          </ProtectedRoute>
        ),
      },
      {
        path: 'fees/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <FeeForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'fees/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <FeeForm />
          </ProtectedRoute>
        ),
      },
      // Assessments
      {
        path: 'assessments',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier', 'board_member', 'auditor']}>
            <Assessments />
          </ProtectedRoute>
        ),
      },
      {
        path: 'assessments/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <AssessmentForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'assessments/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <AssessmentForm />
          </ProtectedRoute>
        ),
      },
      // Payments
      {
        path: 'payments',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier', 'board_member', 'auditor']}>
            <Payments />
          </ProtectedRoute>
        ),
      },
      {
        path: 'payments/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier']}>
            <PaymentForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'payments/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier']}>
            <PaymentForm />
          </ProtectedRoute>
        ),
      },
      // Expenses
      {
        path: 'expenses',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier', 'board_member', 'auditor']}>
            <Expenses />
          </ProtectedRoute>
        ),
      },
      {
        path: 'expenses/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier']}>
            <ExpenseForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'expenses/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier']}>
            <ExpenseForm />
          </ProtectedRoute>
        ),
      },
      // Accounts
      {
        path: 'accounts',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier']}>
            <Accounts />
          </ProtectedRoute>
        ),
      },
      // Funds
      {
        path: 'funds',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor']}>
            <Funds />
          </ProtectedRoute>
        ),
      },
      // Meetings
      {
        path: 'meetings',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor', 'owner']}>
            <Meetings />
          </ProtectedRoute>
        ),
      },
      {
        path: 'meetings/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member']}>
            <MeetingForm />
          </ProtectedRoute>
        ),
      },
      {
        path: 'meetings/:id/edit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member']}>
            <MeetingForm />
          </ProtectedRoute>
        ),
      },
      // Voting
      {
        path: 'voting',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'owner']}>
            <Voting />
          </ProtectedRoute>
        ),
      },
      // Announcements
      {
        path: 'announcements',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor', 'owner', 'resident']}>
            <Announcements />
          </ProtectedRoute>
        ),
      },
      {
        path: 'announcements/new',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member']}>
            <AnnouncementForm />
          </ProtectedRoute>
        ),
      },
      // Complaints
      {
        path: 'complaints',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor', 'owner', 'resident']}>
            <Complaints />
          </ProtectedRoute>
        ),
      },
      // Documents
      {
        path: 'documents',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'board_member', 'auditor', 'owner', 'resident']}>
            <Documents />
          </ProtectedRoute>
        ),
      },
      // Reports
      {
        path: 'reports',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager', 'cashier', 'board_member', 'auditor']}>
            <Reports />
          </ProtectedRoute>
        ),
      },
      // Settings
      {
        path: 'settings',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'property_manager']}>
            <Settings />
          </ProtectedRoute>
        ),
      },
      // Audit
      {
        path: 'audit',
        element: (
          <ProtectedRoute allowedRoles={['system_admin', 'auditor']}>
            <Audit />
          </ProtectedRoute>
        ),
      },
      // Owner/Resident pages
      {
        path: 'my-apartment',
        element: (
          <ProtectedRoute allowedRoles={['owner', 'resident']}>
            <MyApartment />
          </ProtectedRoute>
        ),
      },
      {
        path: 'my-fees',
        element: (
          <ProtectedRoute allowedRoles={['owner']}>
            <MyFees />
          </ProtectedRoute>
        ),
      },
      {
        path: 'my-payments',
        element: (
          <ProtectedRoute allowedRoles={['owner']}>
            <MyPayments />
          </ProtectedRoute>
        ),
      },
    ],
  },
])

export function AppRouter() {
  return <RouterProvider router={router} />
}