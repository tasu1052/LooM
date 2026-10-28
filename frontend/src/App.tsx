import { BrowserRouter } from 'react-router'
import { AuthProvider } from './app/providers/AuthProvider'
import { AppRouter } from './app/router'
import './App.css'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </BrowserRouter>
  )
}
