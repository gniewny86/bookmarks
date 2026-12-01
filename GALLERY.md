# Gallery

The `apps/gallery` workspace is registered at `/gallery` and is reachable from
the shared header's application picker. It fetches the public asset index,
shows Facebook and Instagram in separate sections, and displays the newest days first while preserving
the per-day sequence. It does not need a Firestore collection in this iteration.

The grid has six columns (one on small screens), with one photo stack per day
and a photo-count badge. Clicking a stack opens its first photo in a
native modal dialog with the original photo, previous/next controls, arrow-key
navigation, and Escape to close. Location labels come from filenames.

## Asset preparation (macOS)

```sh
python3 scripts/prepare-gallery.py
```

Sources: `~/Downloads/ig_backup` and `~/Downloads/fb_backup`.
Output: `../gallery-hosting/` (outside the repository). Existing output is never overwritten.
Original formats are retained; JPEG thumbnails have a maximum dimension of 640 px.
`index.json` contains relative paths, dates, location slugs, dimensions, and hashes.
Original image metadata is retained; thumbnails have no copied EXIF/GPS metadata.

## Asset hosting

Live at `https://bookmarks-cce91-gallery.web.app/`.
This is a separate, public asset site, not a deployment of the main app.
It does not change Firestore, billing, or the GitHub Pages build.
The index has a public CORS header for requests from the main app.
The app loads all photos and thumbnails from this hosting URL, never from its
own repository or build output. The sibling `gallery-hosting` directory is only
a local staging copy for Firebase deployments; do not add it to the repository.

Authenticate on your own computer if needed:

```sh
npx --yes --package firebase-tools firebase login
```

The `bookmarks-cce91-gallery` Hosting site has already been created. Deploy only
that asset site:

```sh
node scripts/deploy-gallery.mjs
```

The deployment script reads `firebase.gallery.json` as a template and creates
the actual Firebase config in the external asset directory. Firebase requires
files to stay inside its deployment root; this keeps that root outside the repo.
All uploaded photos are public. Firebase Hosting on Spark has usage limits.

## Tests and application build

```sh
node --test apps/gallery/scripts/photos.test.mjs
npm run lint
npm run build:pages
```

The main app build is still deployed through the existing GitHub Pages workflow.
Deploying `firebase.gallery.json` publishes only assets, not the application UI.
`docs/` is generated build output, not a place to keep source documentation.
