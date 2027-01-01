import '@fontsource/marcellus/400.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Singing Bowl"
      headline="Stillness, wrong room"
      note="This quiet corner has no bowl to strike."
    />
  </StrictMode>,
)
