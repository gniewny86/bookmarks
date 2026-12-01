import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { facebookPhotos, instagramPhotos, groupPhotosByDate, locationFromFilename } from '../src/lib/photos.js'

test('groups by date and retains viewer indices across groups', () => {
  const photos = [photo('2026-02-01', 1), photo('2026-02-01', 2), photo('2026-01-01', 1)]
  const groups = groupPhotosByDate(photos)
  assert.deepEqual(groups.map((group) => group.date), ['2026-02-01', '2026-01-01'])
  assert.deepEqual(groups.map((group) => group.photos.map((item) => item.index)), [[0, 1], [2]])
  assert.equal(groups[1].photos[0].photo, photos[2])
  assert.deepEqual(groupPhotosByDate([]), [])
})

test('location comes from the filename, with a fallback', () => {
  assert.equal(locationFromFilename('fb_backup_2026-05-03_01_skalni-mesto-adrspach.avif'), 'Skalne Miasto, Adršpach')
  assert.equal(locationFromFilename('fb_backup_2026-06-18_01.jpg'), '')
  assert.equal(locationFromFilename('ig_backup_2026-06-18_01.jpg'), '')
  assert.equal(locationFromFilename('ig_backup_2026-06-18_01_new-york.jpg'), 'Nowy Jork')
  assert.equal(locationFromFilename('fb_backup_2026-01-01_01_philadelphia.jpg'), 'Filadelfia')
  assert.equal(locationFromFilename('fb_backup_2026-01-01_01_jezioro-goczalkowickie.jpg'), 'Jezioro Goczałkowickie')
})

const photo = (date, sequence) => {
  const filename = `fb_backup_${date}_${String(sequence).padStart(2, '0')}_leskowiec.jpg`
  return {
    source: 'facebook', id: `${date}-${sequence}`, date, sequence, filename,
    image: `images/fb/${filename}`, thumbnail: `thumbnails/fb/${filename}`,
  }
}

test('only Facebook, newest days first and tagged-first sequence retained', () => {
  const list = facebookPhotos({ photos: [
    photo('2025-01-01', 1), photo('2026-01-01', 2),
    { source: 'instagram' }, photo('2026-01-01', 1),
  ] })
  assert.deepEqual(list.map((p) => p.id), ['2026-01-01-1', '2026-01-01-2', '2025-01-01-1'])
  assert.equal(list[0].imageUrl, `https://bookmarks-cce91-gallery.web.app/${list[0].image}`)
})

test('rejects invalid manifest and paths outside the public Facebook directory', () => {
  assert.throws(() => facebookPhotos({}))
  assert.throws(() => facebookPhotos({ photos: [{ ...photo('2026-01-01', 1), image: 'https://example.com/photo.jpg' }] }))
})

test('prefers explicit locationName to a name derived from a filename', () => {
  const [result] = facebookPhotos({ photos: [{
    ...photo('2026-01-01', 1), locationName: 'Pełna polska nazwa',
  }] })
  assert.equal(result.locationName, 'Pełna polska nazwa')
})

const localIndex = new URL('../../../../gallery-hosting/index.json', import.meta.url)
test('current prepared index parses without losing Facebook photos', { skip: !existsSync(localIndex) }, async () => {
  const data = JSON.parse(await readFile(localIndex, 'utf8'))
  const list = facebookPhotos(data)
  assert.equal(list.length, data.photos.filter((p) => p.source === 'facebook').length)
  assert.ok(list.length > 0)
  const instagram = instagramPhotos(data)
  assert.equal(instagram.length, data.photos.filter((p) => p.source === 'instagram').length)
  assert.ok(instagram.length > 0)
  assert.ok(instagram.every((p) => p.imageUrl.includes('/images/ig/')))
  assert.ok(instagram.filter((p) => p.locationSlug).every((p) => p.locationName))
})

test('Instagram validates its own image paths and ignores Facebook photos', () => {
  const filename = 'ig_backup_2026-01-01_01.jpg'
  const instagram = {
    source: 'instagram', id: 'ig-2026-01-01-01', date: '2026-01-01', sequence: 1,
    filename, image: `images/ig/${filename}`, thumbnail: `thumbnails/ig/${filename}`,
  }
  assert.equal(instagramPhotos({ photos: [photo('2026-01-01', 1), instagram] }).length, 1)
  const [withLocation] = instagramPhotos({ photos: [{
    ...instagram, locationSlug: 'jezioro-goczalkowickie', locationName: 'Jezioro Goczałkowickie',
  }] })
  assert.equal(withLocation.locationName, 'Jezioro Goczałkowickie')
  assert.throws(() => instagramPhotos({ photos: [{ ...instagram, image: `images/fb/${filename}` }] }))
})
