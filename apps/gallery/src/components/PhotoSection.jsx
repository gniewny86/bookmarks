import { groupPhotosByDate } from '../lib/photos.js'

export default function PhotoSection({ title, photos, searching, onOpen }) {
  const groups = groupPhotosByDate(photos)

  return (
    <section className="gallery-section" aria-label={title}>
      <div className="gallery-heading">
        <h1>{title}</h1>
        <span>{photos.length} photos</span>
      </div>
      {photos.length === 0 ? (
        <p className="gallery-empty">{searching ? 'No results found.' : 'No photos yet.'}</p>
      ) : (
        <ul className="gallery-grid" aria-label={`${title} photos grouped by date`}>
          {groups.map((group, groupIndex) => {
            const { photo, index } = group.photos[0]
            const locations = [...new Set(group.photos.map((item) => item.photo.locationName).filter(Boolean))].join(' / ')
            const count = group.photos.length
            return (
              <li key={group.date}>
                <button
                  type="button"
                  className="gallery-card"
                  onClick={() => onOpen(index)}
                  aria-label={`Open ${count} photos: ${group.date} ${locations}`}
                >
                  <span className={`gallery-stack${count > 1 ? ' gallery-stack--multiple' : ''}`}>
                    <img
                      src={photo.thumbnailUrl}
                      alt=""
                      loading={groupIndex < 4 && title === 'Facebook' ? 'eager' : 'lazy'}
                      decoding="async"
                      width="640"
                      height="640"
                    />
                    <span className="gallery-stack__count" aria-hidden="true">
                      {count} {count === 1 ? 'photo' : 'photos'}
                    </span>
                  </span>
                  <span className="gallery-card__location">
                    <time dateTime={group.date}>{group.date}</time>{' '}{locations}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
