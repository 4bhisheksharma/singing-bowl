import '@fontsource/marcellus/400.css'
import './kit/kit.css'
import './app.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { NotFound } from './kit/NotFound.tsx'
import { Zero } from './Lost.tsx'
import './lost.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NotFound
      siteName="Singing Bowl"
      headline="It’s quiet here"
      note="A little too quiet. There’s no page at this address."
      act="Strike the bowl"
      zero={<Zero />}
    />
  </StrictMode>,
)
