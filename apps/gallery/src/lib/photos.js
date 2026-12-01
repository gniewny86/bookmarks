export const ASSET_BASE = 'https://bookmarks-cce91-gallery.web.app/'

export function groupPhotosByDate(photos) {
  const groups = new Map()
  photos.forEach((photo, index) => {
    if (!groups.has(photo.date)) groups.set(photo.date, { date: photo.date, photos: [] })
    groups.get(photo.date).photos.push({ photo, index })
  })
  return [...groups.values()]
}

export function locationFromFilename(filename) {
  const match = /^(?:fb|ig)_backup_\d{4}-\d{2}-\d{2}_\d+_(.+)\.[a-z0-9]+$/i.exec(filename)
  if (!match) return ''
  return locationNames[match[1]] ??
    match[1].replaceAll('-', ' ').replace(/\b[a-z]/g, (letter) => letter.toUpperCase())
}

export function facebookPhotos(manifest) {
  return sourcePhotos(manifest, 'facebook', 'fb')
}

export function instagramPhotos(manifest) {
  return sourcePhotos(manifest, 'instagram', 'ig')
}

function sourcePhotos(manifest, source, prefix) {
  if (!Array.isArray(manifest?.photos)) throw new Error('Invalid photo index')

  return manifest.photos
    .filter((photo) => photo.source === source)
    .map((photo) => {
      if (
        typeof photo.filename !== 'string' ||
        !new RegExp(`^${prefix}_backup_\\d{4}-\\d{2}-\\d{2}_\\d+(?:_[a-z0-9-]+)?\\.(jpg|jpeg|avif|png)$`, 'i').test(photo.filename) ||
        photo.image !== `images/${prefix}/${photo.filename}` ||
        photo.thumbnail !== `thumbnails/${prefix}/${photo.filename.replace(/\.[^.]+$/, '.jpg')}` ||
        !/^\d{4}-\d{2}-\d{2}$/.test(photo.date) ||
        !Number.isInteger(photo.sequence) ||
        typeof photo.id !== 'string'
      ) throw new Error(`Invalid ${source} photo`)

      return {
        ...photo,
        locationName: typeof photo.locationName === 'string'
          ? photo.locationName.trim()
          : locationFromFilename(photo.filename),
        imageUrl: new URL(photo.image, ASSET_BASE).href,
        thumbnailUrl: new URL(photo.thumbnail, ASSET_BASE).href,
      }
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.sequence - b.sequence)
}

export async function getGalleryPhotos(signal) {
  const response = await fetch(new URL('index.json', ASSET_BASE), { signal })
  if (!response.ok) throw new Error(`Could not load photos (${response.status})`)
  const manifest = await response.json()
  return [...facebookPhotos(manifest), ...instagramPhotos(manifest)]
}
import locationNames from './location-names.json' with { type: 'json' }
