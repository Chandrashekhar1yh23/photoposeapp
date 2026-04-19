/**
 * App.jsx — Root with simple state-based page routing
 *
 * We use useState over React Router intentionally:
 * - No extra dependency
 * - The app only has 2 pages (Guide + Gallery)
 * - URL routing adds little value for a camera-based PWA
 */
import { useState } from 'react'
import Guide   from './pages/Guide'
import Gallery from './pages/Gallery'

function App() {
  const [page, setPage] = useState('guide')  // 'guide' | 'gallery'

  if (page === 'gallery') {
    return <Gallery onBack={() => setPage('guide')} />
  }

  return <Guide onOpenGallery={() => setPage('gallery')} />
}

export default App
