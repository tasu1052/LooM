import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource-variable/bodoni-moda/standard.css'
import '@fontsource-variable/bodoni-moda/standard-italic.css'
import '@fontsource/ibm-plex-mono/500.css'
import './styles/tokens.css'
import './styles/theme.css'
import './index.css'
import { App } from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
