import { useEffect, useRef } from 'react'

export default function PhotoViewer({ photos, index, onChange, onClose }) {
  const dialogRef = useRef(null)
  const photo = photos[index]

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [])

  function move(direction) {
    onChange((index + direction + photos.length) % photos.length)
  }

  return (
    <dialog
      ref={dialogRef}
      className="gallery-viewer"
      aria-labelledby="gallery-viewer-caption"
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="gallery-viewer__toolbar">
        <span aria-live="polite">{index + 1} / {photos.length}</span>
        <button type="button" className="gallery-viewer__control" onClick={onClose} aria-label="Close photo">
          <span aria-hidden="true">×</span>
        </button>
      </div>
      <div className="gallery-viewer__stage">
        <button
          type="button"
          className="gallery-viewer__control"
          aria-label="Previous photo"
          onClick={() => move(-1)}
          disabled={photos.length < 2}
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div className="gallery-viewer__image-area">
          <img
            key={photo.id}
            className="gallery-viewer__image"
            src={photo.imageUrl}
            alt={[photo.date, photo.locationName].filter(Boolean).join(' ')}
            onError={(event) => {
              const image = event.currentTarget
              if (image.src !== photo.thumbnailUrl) image.src = photo.thumbnailUrl
            }}
          />
        </div>
        <button
          type="button"
          className="gallery-viewer__control"
          aria-label="Next photo"
          onClick={() => move(1)}
          disabled={photos.length < 2}
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
      <div id="gallery-viewer-caption" className="gallery-viewer__caption" aria-live="polite">
        {photo.locationName && <strong>{photo.locationName}</strong>}
        <time dateTime={photo.date}>{photo.date}</time>
      </div>
    </dialog>
  )
}
