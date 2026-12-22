import { AppRouter } from './routes'
import { AuthProvider } from './contexts/AuthContext'
import { DataProvider } from './contexts/DataContext'
import { Toaster } from './components/ui/toaster'
import './index.css'

function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <AppRouter />
        <Toaster />
      </DataProvider>
    </AuthProvider>
  )
}

export default App