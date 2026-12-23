import { createBrowserRouter, createRoutesFromElements, Navigate, Route } from 'react-router-dom'
import { Layout } from './components/Layout'
import Board from './pages/Board'
import Recent from './pages/Recent'
import Ask from './pages/Ask'
import ItemPage from './pages/ItemPage'
import { NewItem, EditItem } from './pages/ItemFormPages'
import Backup from './pages/Backup'
import Places from './pages/Places'
import Timeline from './pages/Timeline'
import NotFound from './pages/NotFound'

// a data router, so navigation can run as a view transition
export const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Layout />}>
      <Route index element={<Board />} />
      <Route path="recent" element={<Recent />} />
      <Route path="ask" element={<Ask />} />
      <Route path="items/new" element={<NewItem />} />
      <Route path="items/:id" element={<ItemPage />} />
      <Route path="items/:id/edit" element={<EditItem />} />
      <Route path="backup" element={<Backup />} />
      <Route path="places" element={<Places />} />
      <Route path="timeline" element={<Timeline />} />
      {/* the board replaced the item list */}
      <Route path="items" element={<Navigate to="/" replace />} />
      <Route path="*" element={<NotFound />} />
    </Route>,
  ),
)
