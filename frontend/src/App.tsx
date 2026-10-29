import { BrowserRouter } from 'react-router'
import { AuthProvider } from './app/providers/AuthProvider'
import { AppRouter } from './app/router'
import { ToastProvider } from './shared/ui/Toast'
import './App.css'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <AppRouter />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
