# Gallery

The `apps/gallery` workspace is registered at `/gallery` and is reachable from
the shared header's application picker. It fetches the public asset index,
shows Facebook and Instagram in separate sections, and displays the newest days first while preserving
the per-day sequence. It does not need a Firestore collection in this iteration.

The grid has six columns (one on small screens), with one photo stack per day
and a photo-count badge. Clicking a stack opens its first photo in a
native modal dialog with the original photo, previous/next controls, arrow-key
navigation, and Escape to close. Location labels use the `locationName` field;
`locationSlug` remains the stable filename-safe identifier. Polish names are
maintained in `apps/gallery/src/lib/location-names.json`. For older hosted
indices without `locationName`, the app uses that dictionary as a fallback.

Update the external local asset index without deploying:

```sh
python3 scripts/update-gallery-locations.py
```

## Zasady dla kolejnych zmian i importów

- Przed pracą nad Gallery przeczytaj ten plik i stosuj poniższe zasady.
- Każde zdjęcie w indeksie ma osobne pola `locationSlug` i `locationName`.
  Slug służy do identyfikacji i nazw plików; nie jest nazwą do wyświetlania.
- `locationName` to pełna nazwa z polskimi znakami oraz polskim odpowiednikiem
  geograficznym, gdy istnieje, np. `jezioro-goczalkowickie` →
  `Jezioro Goczałkowickie`, `philadelphia` → `Filadelfia`,
  `new-york` → `Nowy Jork`. Nie zmieniaj przy tym slugów ani nazw plików.
- Przy nowych lokalizacjach najpierw uzupełnij
  `apps/gallery/src/lib/location-names.json`, a następnie uruchom
  `python3 scripts/update-gallery-locations.py`. Generator nowych paczek również
  korzysta z tego słownika. Nie zgaduj niepewnych lokalizacji.
- Pod albumami i w podglądzie zdjęć wyświetlaj `locationName`. Wyszukiwanie
  powinno uwzględniać pełną nazwę, datę i slug.
- Przy braku lokalizacji zapisuj `locationName: null` i pokazuj samą datę,
  bez tekstu „Unknown location”.
- Ręcznie wskazane lokalizacje dla źródła i daty zapisuj w
  `apps/gallery/src/lib/location-overrides.json`. Stosuje je generator paczki
  oraz `scripts/update-gallery-locations.py`; nie zgaduj dat przy braku albumu.
- Dla Instagrama importuj lokalizację z sekcji `Place` w oryginalnym
  `your_instagram_activity/media/posts.html`, nie z OCR. Przypisuj ją wszystkim
  zdjęciom danego posta, dopasowując zawartość plików po SHA-256 i weryfikując datę.
  Nie dopasowuj wyłącznie po dacie: tego samego dnia mogą być posty z różnych miejsc.
  Przy braku `Place` nie zgaduj lokalizacji na podstawie innych postów.
- Aliasy nazw eksportu Instagrama są zapisane w
  `apps/gallery/src/lib/instagram-location-slugs.json`; pełne nazwy polskie
  pozostają we wspólnym `location-names.json`. Import nie zmienia nazw ani ścieżek
  istniejących zdjęć. Dla nowych paczek podaj `--instagram-export` generatorowi,
  aby nie zgubić metadanych lokalizacji.
- Podpis albumu ma format `YYYY-MM-DD Lokalizacja`. Jeden dzień to jeden stos
  zdjęć; zdjęcia z tagiem lokalizacji są pierwsze w kolejności danego dnia.
- Facebook jest nad Instagramem. Na desktopie pokazuj sześć stosów w rzędzie,
  na mobile (do 640 px) jeden.
- Nagłówek korzysta ze wspólnego `PageHeader`. W wyborze aplikacji Gallery
  znajduje się nad Passwords.
- Podgląd ma tylko czarny overlay, bez niebieskiego panelu. Strzałki i „×”
  nie mają tła, a ich rozmiar wynosi `3rem` (1,5 raza pierwotnego rozmiaru).
- Zdjęcia, miniatury i indeks pozostają poza repozytorium w
  `../gallery-hosting/`. Aplikacja pobiera je wyłącznie z Firebase Hosting.
  Nie dodawaj tych plików do repozytorium ani do `docs/`.
- Nie wykonuj `git push` ani publikacji bez uprzedniej, wyraźnej zgody
  użytkownika. Lokalny build nie oznacza zgody na publikację.
- Przed publikacją uruchom testy Gallery, lint i build opisane poniżej.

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

### Uzupełnianie lokalizacji istniejących zdjęć Instagrama

```sh
# Najpierw odczyt i podgląd lokalizacji (bez zapisu):
python3 scripts/import_instagram_locations.py --export "/ścieżka/do/eksportu"
# Następnie aktualizacja indeksu poza repozytorium (bez publikacji):
python3 scripts/import_instagram_locations.py --export "/ścieżka/do/eksportu" --write
```

W generatorze nowej paczki:

```sh
python3 scripts/prepare-gallery.py --instagram-export "/ścieżka/do/eksportu"
```

Aktualizacja lokalnego indeksu nie zmienia indeksu online. Publikacja metadanych
na Firebase Hosting wymaga osobnej zgody użytkownika.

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
