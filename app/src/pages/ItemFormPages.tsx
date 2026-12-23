import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store'
import type { Draft } from '../types'
import { usePageTitle } from '../hooks'
import { ItemForm, blankDraft } from '../components/ItemForm'

export function NewItem() {
  usePageTitle('Add an item')
  const { save } = useStore()
  const navigate = useNavigate()
  const { key } = useLocation()
  const [round, setRound] = useState(0)
  const [seed, setSeed] = useState<Draft | undefined>()
  const [saved, setSaved] = useState('')

  function onSave(d: Draft, again: boolean) {
    const id = save(d)
    if (!again) {
      navigate(`/items/${id}`, { state: { fresh: true }, viewTransition: true })
      return
    }
    // keep what repeats across a batch of purchases, clear what doesn't
    const { art, category, brand, store, purchaseDate, location } = d
    setSeed({ ...blankDraft(), art, category, brand, store, purchaseDate, location })
    setSaved(`Saved ${d.name}. Add the next one.`)
    setRound((r) => r + 1)
    window.scrollTo(0, 0)
  }

  return (
    <>
      <p className="saved" role="status">
        {saved}
      </p>
      {/* "default" means this page was opened directly, so there is nothing to go back to */}
      <ItemForm key={round} seed={seed} title="Hang something new" allowAgain onSave={onSave} onCancel={() => (key === 'default' ? navigate('/') : navigate(-1))} />
    </>
  )
}

export function EditItem() {
  const { id } = useParams()
  const { data, ready, save } = useStore()
  const navigate = useNavigate()
  const item = data.items.find((i) => i.id === id)
  usePageTitle(item ? `Edit ${item.name}` : 'Edit item')

  if (!ready) return null
  if (!item) {
    return (
      <>
        <h1 tabIndex={-1}>That item isn’t here.</h1>
        <p className="lead">It may have been deleted, or the link is from another browser.</p>
        <div className="actions">
          <Link to="/" className="btn primary">
            Back to the board
          </Link>
        </div>
      </>
    )
  }
  return (
    <ItemForm
      key={item.id}
      initial={item}
      title={`Edit ${item.name}`}
      onSave={(d) => {
        save(d)
        navigate(`/items/${item.id}`, { replace: true, viewTransition: true })
      }}
      onCancel={() => navigate(`/items/${item.id}`, { replace: true, viewTransition: true })}
    />
  )
}
