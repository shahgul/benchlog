import { Link } from 'react-router-dom'
import { Sticker } from '../components/Sticker'
import { usePageTitle } from '../hooks'

export default function NotFound() {
  usePageTitle('Not found')
  return (
    <div className="bare">
      <div className="bare-board holes b-screens">
        <Sticker art="box" className="sil" />
      </div>
      <h1>Nothing hangs here</h1>
      <p className="lead">There is no page at this address. Everything you own is on the board.</p>
      <div className="actions">
        <Link to="/" className="btn primary">
          Back to the board
        </Link>
      </div>
    </div>
  )
}
