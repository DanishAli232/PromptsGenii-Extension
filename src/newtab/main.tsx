import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/page.css'
import { NewTab } from './NewTab'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NewTab />
  </StrictMode>,
)
