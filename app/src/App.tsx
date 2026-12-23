import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/Layout'
import Board from './pages/Board'
import Recent from './pages/Recent'
import Ask from './pages/Ask'
import ItemPage from './pages/ItemPage'
import { NewItem, EditItem } from './pages/ItemFormPages'
import Backup from './pages/Backup'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Board />} />
        <Route path="recent" element={<Recent />} />
        <Route path="ask" element={<Ask />} />
        <Route path="items/new" element={<NewItem />} />
        <Route path="items/:id" element={<ItemPage />} />
        <Route path="items/:id/edit" element={<EditItem />} />
        <Route path="backup" element={<Backup />} />
        {/* pages the tool board replaced */}
        {['items', 'timeline', 'places'].map((p) => (
          <Route key={p} path={p} element={<Navigate to="/" replace />} />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
