import '@fontsource/marcellus/400.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Support } from './kit/Support.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Support siteName="Singing Bowl" line="If the bowls helped you slow down, a plate of momo is best eaten slowly too." />
  </StrictMode>,
)
