import { useEffect, useState } from 'react'
import { Loader, PageHeader } from '@bookmarks/ui'
import { BookmarkIcon } from '@bookmarks/assets'
import PhotoViewer from './components/PhotoViewer.jsx'
import PhotoSection from './components/PhotoSection.jsx'
import { getGalleryPhotos } from './lib/photos.js'
import './styles.css'

export default function GalleryPage() {
  const [photos, setPhotos] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [selection, setSelection] = useState(null)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    getGalleryPhotos(controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) setPhotos(list)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError('Could not load photos. Please try again.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [attempt])

  const query = searchQuery.trim().toLowerCase()
  const visiblePhotos = photos.filter((photo) =>
    `${photo.date} ${photo.locationName} ${photo.locationSlug ?? ''}`.toLowerCase().includes(query),
  )
  const selectedPhotos = selection
    ? visiblePhotos.filter((photo) => photo.source === selection.source)
    : []

  return (
    <div className="page gallery-page">
      {loading && <Loader />}
      <PageHeader
        title="Gallery"
        icon={BookmarkIcon}
        searchValue={searchQuery}
        onSearchChange={(value) => {
          setSelection(null)
          setSearchQuery(value)
        }}
      />
      <main className="page__content">
        {error ? (
          <div className="gallery-empty" role="alert">
            <p>{error}</p>
            <button type="button" onClick={() => {
              setError('')
              setLoading(true)
              setAttempt((value) => value + 1)
            }}>Try again</button>
          </div>
        ) : loading ? null : (
          <>
            <PhotoSection
              title="Facebook"
              photos={visiblePhotos.filter((photo) => photo.source === 'facebook')}
              searching={Boolean(query)}
              onOpen={(index) => setSelection({ source: 'facebook', index })}
            />
            <PhotoSection
              title="Instagram"
              photos={visiblePhotos.filter((photo) => photo.source === 'instagram')}
              searching={Boolean(query)}
              onOpen={(index) => setSelection({ source: 'instagram', index })}
            />
          </>
        )}
      </main>
      {selection !== null && (
        <PhotoViewer
          photos={selectedPhotos}
          index={selection.index}
          onChange={(index) => setSelection((current) => ({ ...current, index }))}
          onClose={() => setSelection(null)}
        />
      )}
    </div>
  )
}
