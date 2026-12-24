import { ConfirmProvider } from './components/common/confirm'
import { Toaster } from './components/ui/toaster'
import { AuthProvider } from './contexts/AuthContext'
import { AppRouter } from './routes'

export default function App() {
  return (
    <AuthProvider>
      <ConfirmProvider>
        <AppRouter />
        <Toaster />
      </ConfirmProvider>
    </AuthProvider>
  )
}
