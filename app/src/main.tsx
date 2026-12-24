import '@fontsource-variable/onest'
import '@fontsource-variable/bricolage-grotesque/opsz'
import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
// first, so the cascade layers are declared in order
import './styles/tailwind.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/item.css'
import './styles/search.css'
import './styles/motion.css'
import './styles/play.css'
import { router } from './App'
import { StoreProvider } from './store'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <StoreProvider>
        <RouterProvider router={router} />
      </StoreProvider>
    </MotionConfig>
  </StrictMode>,
)
