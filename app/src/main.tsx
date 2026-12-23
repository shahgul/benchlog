import '@fontsource/atkinson-hyperlegible/400'
import '@fontsource/atkinson-hyperlegible/700'
import '@fontsource/dela-gothic-one/400'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './styles/base.css'
import './styles/shell.css'
import './styles/item.css'
import './styles/search.css'
import App from './App'
import { StoreProvider } from './store'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <StoreProvider>
        <App />
      </StoreProvider>
    </BrowserRouter>
  </StrictMode>,
)
